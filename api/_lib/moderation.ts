// Server side of the moderation report (issue #98): gathers the facts about a
// submission with plain code, and stores the finished report.
//
// projectReviews/{projectId} holds one report per project, for the version in
// `contentHash`. Only admins can read it (firestore.rules) and only the server
// writes it. It is kept after a decision, as a record of what the admin saw.

import { createHash } from 'node:crypto';
import { buildHeaders, fetchReadmeRaw } from './githubServer.js';
import { parseRepo } from './commitDigest.js';
import { isCheckableUrl, repoUrlVariants, toModerationReport, type ModerationReport, type RepoFacts } from '../../shared/moderationReport.js';

const COLLECTION = 'projectReviews';
const GITHUB_API_BASE = 'https://api.github.com';
const FETCH_TIMEOUT_MS = 6000;
const enc = encodeURIComponent;

const asText = (value: unknown) => (typeof value === 'string' ? value : '');

/**
 * Everything the report is written from. A change to any of these makes the saved
 * report out of date, so the next request writes a new one.
 */
export function moderationContentHash(project: Record<string, unknown>): string {
  const techList = Array.isArray(project.techStack)
    ? project.techStack.filter((t): t is string => typeof t === 'string')
    : [];
  const canonical = JSON.stringify({
    title: asText(project.title).trim(),
    description: asText(project.description).replace(/\r\n/g, '\n').trim(),
    techStack: Array.from(new Set(techList.map((t) => t.trim()).filter(Boolean))).sort(),
    repoUrl: asText(project.repoUrl).trim(),
    demoUrl: asText(project.demoUrl).trim(),
    websiteUrl: asText(project.websiteUrl).trim(),
  });
  return createHash('sha256').update(canonical).digest('hex');
}

export async function readSavedReview(db: FirebaseFirestore.Firestore, projectId: string): Promise<ModerationReport | null> {
  try {
    const snap = await db.collection(COLLECTION).doc(projectId).get();
    return snap.exists ? toModerationReport(snap.data()) : null;
  } catch (err) {
    console.warn('[moderation] could not read the saved report:', err);
    return null;
  }
}

export async function saveReview(db: FirebaseFirestore.Firestore, projectId: string, report: ModerationReport): Promise<boolean> {
  try {
    // Firestore rejects undefined, and the report is plain JSON anyway.
    await db.collection(COLLECTION).doc(projectId).set(JSON.parse(JSON.stringify(report)));
    return true;
  } catch (err) {
    console.error('[moderation] could not save the report:', err);
    return false;
  }
}

async function fetchWithTimeout(url: string, init: RequestInit = {}): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function githubJson(path: string, headers: Record<string, string>): Promise<{ status: number; data: any }> {
  try {
    const res = await fetchWithTimeout(`${GITHUB_API_BASE}${path}`, { headers });
    const data = res.ok ? await res.json().catch(() => null) : null;
    return { status: res.status, data };
  } catch {
    return { status: 0, data: null };
  }
}

/**
 * Opens the demo link without following redirects (a redirect still counts as
 * loading), so a student's link can't bounce the server to somewhere internal.
 */
async function checkDemoLink(url: string): Promise<'ok' | 'failed' | 'unsafe'> {
  if (!isCheckableUrl(url)) return 'unsafe';
  try {
    const res = await fetchWithTimeout(url.trim(), {
      method: 'GET',
      redirect: 'manual',
      headers: { 'User-Agent': 'GoBoard-Moderation-Check', Accept: 'text/html,*/*' },
    });
    // Don't download the page; the status is all we need.
    res.body?.cancel().catch(() => {});
    return res.status > 0 && res.status < 400 ? 'ok' : 'failed';
  } catch {
    return 'failed';
  }
}

async function findDuplicates(
  db: FirebaseFirestore.Firestore,
  projectId: string,
  owner: string,
  repo: string
): Promise<Array<{ id: string; title: string }>> {
  try {
    const projects = db.collection('projects');
    const [byUrl, byMeta] = await Promise.all([
      projects.where('repoUrl', 'in', repoUrlVariants(owner, repo)).limit(10).get(),
      projects.where('githubMeta.fullName', '==', `${owner}/${repo}`).limit(10).get(),
    ]);
    const seen = new Map<string, string>();
    for (const d of [...byUrl.docs, ...byMeta.docs]) {
      const data = d.data() || {};
      if (d.id !== projectId && data.approvalStatus === 'approved') seen.set(d.id, asText(data.title) || 'Untitled');
    }
    return Array.from(seen, ([id, title]) => ({ id, title }));
  } catch (err) {
    console.warn('[moderation] duplicate check failed:', err);
    return [];
  }
}

export interface GatheredFacts {
  facts: RepoFacts;
  /** For the AI prompt. */
  readme: string | null;
  repoDescription: string | null;
  topLevelFiles: string[];
}

/** Everything plain code can find out about a submission. Never throws. */
export async function gatherFacts(
  db: FirebaseFirestore.Firestore,
  projectId: string,
  project: Record<string, any>
): Promise<GatheredFacts> {
  const parsed = parseRepo(project.repoUrl);
  const demoUrl = asText(project.demoUrl).trim() || asText(project.websiteUrl).trim() || null;

  // The submitter's linked GitHub login, if any.
  let submitterLogin: string | null = null;
  if (typeof project.authorUid === 'string' && project.authorUid) {
    try {
      const user = await db.collection('users').doc(project.authorUid).get();
      const u = user.data() || {};
      submitterLogin = asText(u.githubProfile?.displayUsername) || asText(u.githubUsernameLower) || null;
    } catch {
      submitterLogin = null;
    }
  }

  const facts: RepoFacts = {
    repoLinked: !!parsed,
    repoFullName: parsed ? `${parsed.owner}/${parsed.repo}` : null,
    repoFound: false,
    githubUnavailable: false,
    isFork: false,
    forkParent: null,
    fromTemplate: null,
    isEmpty: false,
    hasReadme: false,
    submitterLogin,
    submitterIsOwner: false,
    submitterIsContributor: false,
    totalCommits: null,
    submitterCommits: null,
    lastPushAt: null,
    demoUrl,
    demoStatus: null,
    duplicateOf: [],
  };

  const demoCheck = demoUrl ? checkDemoLink(demoUrl) : Promise.resolve(null);

  let readme: string | null = null;
  let repoDescription: string | null = null;
  let topLevelFiles: string[] = [];

  if (parsed) {
    const { owner, repo } = parsed;
    const headers = buildHeaders(process.env.GITHUB_TOKEN);
    const meta = await githubJson(`/repos/${enc(owner)}/${enc(repo)}`, headers);

    if (meta.status === 404) {
      facts.repoFound = false;
    } else if (!meta.data) {
      // Rate limit, outage or timeout: unknown, not a problem with the project.
      facts.githubUnavailable = true;
    } else {
      const r = meta.data;
      const fullName = asText(r.full_name) || `${owner}/${repo}`;
      const [canonicalOwner, canonicalRepo] = fullName.split('/');
      facts.repoFound = r.private !== true;
      facts.repoFullName = fullName;
      facts.isFork = r.fork === true;
      facts.forkParent = asText(r.parent?.full_name) || null;
      facts.fromTemplate = asText(r.template_repository?.full_name) || null;
      facts.isEmpty = Number(r.size) === 0;
      facts.lastPushAt = asText(r.pushed_at) || null;
      repoDescription = asText(r.description).trim() || null;

      const login = submitterLogin?.toLowerCase() ?? null;
      facts.submitterIsOwner = !!login && asText(r.owner?.login).toLowerCase() === login;

      const [contributors, contents, readmeText, duplicates] = await Promise.all([
        githubJson(`/repos/${enc(canonicalOwner)}/${enc(canonicalRepo)}/contributors?per_page=100`, headers),
        githubJson(`/repos/${enc(canonicalOwner)}/${enc(canonicalRepo)}/contents`, headers),
        fetchReadmeRaw(headers, canonicalOwner, canonicalRepo).catch(() => null),
        findDuplicates(db, projectId, canonicalOwner, canonicalRepo),
      ]);

      if (Array.isArray(contributors.data)) {
        let total = 0;
        let mine = 0;
        for (const c of contributors.data) {
          const n = Number(c?.contributions) || 0;
          total += n;
          if (login && asText(c?.login).toLowerCase() === login) {
            mine += n;
            facts.submitterIsContributor = true;
          }
        }
        facts.totalCommits = total;
        facts.submitterCommits = login ? mine : null;
      } else if (contributors.status === 204) {
        // GitHub answers 204 for a repo with no commits.
        facts.totalCommits = 0;
        facts.submitterCommits = login ? 0 : null;
        facts.isEmpty = true;
      }

      if (Array.isArray(contents.data)) {
        topLevelFiles = contents.data.map((f: any) => asText(f?.name)).filter(Boolean).slice(0, 60);
      }
      readme = readmeText;
      facts.hasReadme = !!readmeText?.trim();
      facts.duplicateOf = duplicates;
    }
  }

  facts.demoStatus = await demoCheck;
  return { facts, readme, repoDescription, topLevelFiles };
}
