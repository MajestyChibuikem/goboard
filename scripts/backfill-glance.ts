/**
 * One-time backfill: writes the "At a glance" summary for public projects that
 * don't have one yet (or whose summary is out of date after an edit).
 *
 * Summaries are normally written when a project is submitted or edited, or when a
 * signed-in person opens the project page. Projects from before that existed show
 * no summary to guests until someone signed in opens them; this fills them in.
 *
 * Usage (needs a Firebase service account key with Firestore access, and the same
 * AI key the site uses):
 *   GROQ_API_KEY=... node scripts/backfill-glance.ts --key=path/to/key.json --dry-run
 *   ...then run again without --dry-run.
 * Instead of --key you can set FIREBASE_SERVICE_ACCOUNT to the key's JSON.
 * GITHUB_TOKEN is optional: without it GitHub allows 60 README fetches an hour.
 *
 * Options:
 *   --dry-run        list what would be written; no AI calls, nothing saved
 *   --only=<id>      one project, by document id or slug
 *   --limit=<n>      stop after n summaries
 *   --delay=<ms>     pause between AI calls (default 3000), to stay under rate limits
 *
 * Safe to run more than once: projects with an up-to-date summary are skipped.
 * Needs Node 22.15 or newer (it loads the site's TypeScript server code directly).
 */
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import type { ProjectGlance } from '../shared/projectGlance.ts';

export interface BackfillOptions {
  dryRun: boolean;
  /** One project, by document id or slug. */
  only?: string;
  limit: number;
  delayMs: number;
}

export interface BackfillDeps {
  readSavedGlance: (db: any, projectId: string) => Promise<ProjectGlance | null>;
  createGlance: (db: any, projectId: string, project: Record<string, any>) => Promise<{ glance: ProjectGlance; saved: boolean }>;
  contentHash: (project: Record<string, any>) => string;
  log: (line: string) => void;
  sleep: (ms: number) => Promise<void>;
}

export interface BackfillResult {
  checked: number;
  written: number;
  upToDate: number;
  failed: number;
}

/** The backfill itself, apart from credentials and the command line, so it can be tested. */
export async function backfillGlances(db: any, opts: BackfillOptions, deps: BackfillDeps): Promise<BackfillResult> {
  // Public projects only: the same ones guests can open. A private project's author
  // gets its summary written when they open it themselves.
  const snap = await db.collection('projects').where('approvalStatus', '==', 'approved').get();
  const projects = (snap.docs as Array<{ id: string; data: () => Record<string, any> }>).filter((d) => {
    const p = d.data();
    if (p.isSuspended === true) return false;
    return !opts.only || d.id === opts.only || p.slug === opts.only;
  });

  const result: BackfillResult = { checked: projects.length, written: 0, upToDate: 0, failed: 0 };
  let aiCalls = 0;
  for (const doc of projects) {
    if (result.written >= opts.limit) {
      deps.log(`Stopped after ${opts.limit} (--limit).`);
      break;
    }
    const project = doc.data();
    const label = `${project.title || '(untitled)'} [${doc.id}]`;
    const saved = await deps.readSavedGlance(db, doc.id);
    if (saved && saved.contentHash === deps.contentHash(project)) {
      result.upToDate++;
      continue;
    }
    const why = saved ? 'out of date' : 'missing';

    if (opts.dryRun) {
      deps.log(`  would write  ${label}  (${why})`);
      result.written++;
      continue;
    }
    if (aiCalls > 0 && opts.delayMs > 0) await deps.sleep(opts.delayMs);
    aiCalls++;
    try {
      const { glance, saved: stored } = await deps.createGlance(db, doc.id, project);
      if (!stored) throw new Error('the summary was written but could not be saved to Firestore');
      const summary = glance.summary.length > 80 ? `${glance.summary.slice(0, 80)}…` : glance.summary;
      deps.log(`  wrote  ${label}  (${why}): ${summary}`);
      result.written++;
    } catch (err) {
      deps.log(`  FAILED ${label}: ${err instanceof Error ? err.message : String(err)}`);
      result.failed++;
    }
  }
  return result;
}

function loadCredential(keyPath: string | undefined) {
  let raw = keyPath ? readFileSync(keyPath, 'utf8') : process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) {
    console.error('Pass --key=path/to/service-account.json (or set FIREBASE_SERVICE_ACCOUNT).');
    process.exit(1);
  }
  raw = raw.trim();
  let sa: any;
  try {
    sa = JSON.parse(raw);
  } catch {
    sa = JSON.parse(Buffer.from(raw, 'base64').toString('utf8'));
  }
  if (!sa?.client_email || !sa?.private_key || !sa?.project_id) {
    console.error('That does not look like a service account key (missing client_email, private_key or project_id).');
    process.exit(1);
  }
  return {
    projectId: sa.project_id,
    clientEmail: sa.client_email,
    privateKey: String(sa.private_key).replace(/\\n/g, '\n'),
  };
}

async function main() {
  // The server code imports its own files as "./x.js" (what Vercel builds them to).
  // Running the .ts sources directly, send those imports to the .ts file instead.
  registerHooks({
    resolve(specifier, context, nextResolve) {
      try {
        return nextResolve(specifier, context);
      } catch (err) {
        if (/^\.{1,2}\/.*\.js$/.test(specifier)) {
          return nextResolve(specifier.replace(/\.js$/, '.ts'), context);
        }
        throw err;
      }
    },
  });

  const args = process.argv.slice(2);
  const option = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
  const opts: BackfillOptions = {
    dryRun: args.includes('--dry-run'),
    only: option('only'),
    limit: Number(option('limit') ?? Infinity),
    delayMs: Number(option('delay') ?? 3000),
  };
  if (!Number.isFinite(opts.delayMs) || opts.delayMs < 0 || !(opts.limit > 0)) {
    console.error('--delay must be 0 or more and --limit must be more than 0.');
    process.exit(1);
  }

  const { initializeApp, cert } = await import('firebase-admin/app');
  const { getFirestore } = await import('firebase-admin/firestore');
  const { resolveAiProvider } = await import('../api/_lib/aiProvider.ts');
  const { moderationContentHash } = await import('../api/_lib/moderation.ts');
  const { readSavedGlance, createGlance } = await import('../api/_lib/projectGlance.ts');

  const provider = resolveAiProvider();
  if (!provider && !opts.dryRun) {
    console.error('No AI provider configured. Set GROQ_API_KEY (or AI_PROVIDER and its key), as on Vercel.');
    process.exit(1);
  }

  const credential = loadCredential(option('key'));
  initializeApp({ credential: cert(credential), projectId: credential.projectId });
  const db = getFirestore();

  console.log(
    `Project: ${credential.projectId}` +
      (provider ? `  ·  AI: ${provider.name} ${provider.model}` : '') +
      (opts.dryRun ? '  (DRY RUN: no AI calls, nothing will be written)' : ''),
  );

  const result = await backfillGlances(db, opts, {
    readSavedGlance,
    createGlance: (database, id, project) => createGlance(database, id, project, provider!),
    contentHash: moderationContentHash,
    log: (line) => console.log(line),
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  });

  if (opts.only && result.checked === 0) {
    console.error(`No public project with id or slug "${opts.only}".`);
    process.exit(1);
  }
  console.log(
    `\n${opts.dryRun ? 'Would write' : 'Wrote'} ${result.written}, already up to date ${result.upToDate}` +
      (result.failed ? `, failed ${result.failed} (run again to retry them)` : '') +
      ` · ${result.checked} public project${result.checked === 1 ? '' : 's'} checked.`,
  );
  if (result.failed) process.exitCode = 1;
}

// Run only when started from the command line, not when a test imports it.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
