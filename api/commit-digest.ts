import {
  parseRepo,
  toDigestCommits,
  windowLabel,
  digestMessage,
  isAuthorizedCron,
  bearerToken,
  type DigestCommit,
} from './_lib/commitDigest.js';
import { postToProjectThread } from './_lib/discord.js';

// Commit summaries, run every two hours by .github/workflows/commit-digest.yml.
//
// For each approved project with a GitHub repo: count the commits since the last check,
// and when there are any, notify everyone watching (favouriting) the project and post the
// list in the project's Discord forum thread. The first check of a project only records
// where to start, so nobody gets a project's whole history at once.
//
// Needs CRON_SECRET (the workflow sends it as a Bearer token) and ideally GITHUB_TOKEN
// (5,000 GitHub requests an hour instead of 60). State lives in commitDigests/{projectId}.

const GITHUB_API = 'https://api.github.com';
const CONCURRENCY = 5;
const MAX_PROJECTS = 300;

function githubHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'GoBoard-Commit-Digest',
  };
  const token = process.env.GITHUB_TOKEN?.trim();
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (!process.env.CRON_SECRET?.trim()) {
    console.error('[commit-digest] CRON_SECRET is not set.');
    return res.status(503).json({ error: 'Not configured.' });
  }
  if (!isAuthorizedCron(req.headers?.authorization, process.env.CRON_SECRET)) {
    // Lengths only, never the values: tells a different secret from a missing one
    console.warn(
      '[commit-digest] CRON_SECRET mismatch: sent',
      bearerToken(req.headers?.authorization).length,
      'characters, Vercel has',
      process.env.CRON_SECRET.trim().length
    );
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const [adminMod, { FieldValue }] = await Promise.all([
      import('./_lib/admin.js'),
      import('firebase-admin/firestore'),
    ]);
    if (!adminMod.hasServiceAccountCredentials()) {
      return res.status(503).json({ error: 'Firebase Admin is not configured.' });
    }
    const db = adminMod.getAdminDb();
    const runAt = new Date();

    const projectsSnap = await db.collection('projects').where('approvalStatus', '==', 'approved').get();
    const projects = projectsSnap.docs
      .map((d: any) => ({ id: d.id, data: d.data() || {} }))
      .filter((p: any) => !p.data.isSuspended && parseRepo(p.data.repoUrl))
      .slice(0, MAX_PROJECTS);

    const totals = { projects: projects.length, started: 0, withCommits: 0, commits: 0, notified: 0, errors: 0 };

    const checkProject = async ({ id, data }: { id: string; data: any }) => {
      const tag = `[commit-digest] project=${id}:`;
      const stateRef = db.collection('commitDigests').doc(id);
      const state = await stateRef.get();
      const since: string | undefined = state.exists ? state.data()?.lastCheckedAt : undefined;

      // First check: just remember where to start
      if (!since) {
        await stateRef.set({ lastCheckedAt: runAt.toISOString() }, { merge: true });
        totals.started++;
        return;
      }

      const { owner, repo } = parseRepo(data.repoUrl)!;
      const url =
        `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits` +
        `?since=${encodeURIComponent(since)}&until=${encodeURIComponent(runAt.toISOString())}&per_page=100`;
      const ghRes = await fetch(url, { headers: githubHeaders(), signal: AbortSignal.timeout(8000) });

      if (!ghRes.ok) {
        // 404 gone/private, 409 empty repo: nothing to report, move on.
        // Anything else (403 rate limit, 5xx): keep the old time so nothing is missed.
        if (ghRes.status === 404 || ghRes.status === 409) {
          await stateRef.set({ lastCheckedAt: runAt.toISOString() }, { merge: true });
        } else {
          totals.errors++;
          console.warn(tag, 'GitHub answered', ghRes.status);
        }
        return;
      }

      const commits: DigestCommit[] = toDigestCommits(await ghRes.json().catch(() => []));
      if (commits.length > 0) {
        totals.withCommits++;
        totals.commits += commits.length;
        const title = String(data.title || 'A project');
        const window = windowLabel(since, runAt);
        const message = digestMessage(title, commits.length, window);

        // Everyone watching, except the project's author
        const favs = await db.collectionGroup('favorites').where('projectId', '==', id).get();
        const watchers = [
          ...new Set<string>(
            favs.docs.map((d: any) => d.ref.parent.parent?.id).filter((u: any) => u && u !== data.authorUid)
          ),
        ];
        const now = runAt.toISOString();
        const expiresAt = new Date(runAt.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
        for (let i = 0; i < watchers.length; i += 450) {
          const batch = db.batch();
          watchers.slice(i, i + 450).forEach((uid) => {
            batch.set(db.collection('users').doc(uid).collection('notifications').doc(), {
              type: 'commit_digest',
              userId: uid,
              triggerUid: 'SYSTEM',
              triggerDisplayName: 'GoBoard',
              projectId: id,
              projectTitle: title,
              message,
              previewText: commits
                .slice(-3)
                .map((c) => c.message)
                .join(' · ')
                .slice(0, 100),
              viewedAt: null,
              link: { type: 'project', id },
              createdAt: now,
              expiresAt,
            });
          });
          await batch.commit();
        }
        totals.notified += watchers.length;

        const authorSnap = data.authorUid ? await db.collection('users').doc(data.authorUid).get() : null;
        const owner_ = authorSnap?.data() || {};
        await postToProjectThread(
          db,
          {
            kind: 'commit_digest',
            title,
            slug: data.slug || null,
            projectId: id,
            repoUrl: `https://github.com/${owner}/${repo}`,
            window,
            commits,
          },
          {
            kind: 'project_approved',
            title,
            slug: data.slug || null,
            projectId: id,
            author: String(owner_.displayName || data.displayName || data.studentName || 'A student'),
            authorHandle: owner_.handle || null,
            description: typeof data.description === 'string' ? data.description : undefined,
          }
        );
        console.log(tag, `${commits.length} commit(s), ${watchers.length} watcher(s) notified`);
      }

      await stateRef.set(
        { lastCheckedAt: runAt.toISOString(), ...(commits.length && { lastCommitSha: commits[commits.length - 1].sha }) },
        { merge: true }
      );
    };

    // A few at a time, so one slow repo doesn't hold up the rest and GitHub isn't flooded
    const queue = [...projects];
    await Promise.all(
      Array.from({ length: Math.min(CONCURRENCY, queue.length) }, async () => {
        while (queue.length) {
          const next = queue.shift()!;
          try {
            await checkProject(next);
          } catch (err: any) {
            totals.errors++;
            console.warn(`[commit-digest] project=${next.id}: failed:`, err?.message || err);
          }
        }
      })
    );

    console.log('[commit-digest] done', totals);
    return res.status(200).json({ success: true, ...totals });
  } catch (err: any) {
    console.error('[commit-digest] failed:', err);
    return res.status(500).json({ error: 'Commit digest failed.' });
  }
}
