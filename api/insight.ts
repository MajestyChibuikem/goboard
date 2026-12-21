import { generateStructuredJson, resolveAiProvider, AiNotConfiguredError } from './_lib/aiProvider.js';
import { createRateLimiter } from './_lib/rateLimit.js';
import { buildProjectSummaryPrompt, parseProjectSummaryResponse } from '../shared/projectSummary.js';
import { buildGlancePrompt, parseGlanceResponse, GLANCE_SCHEMA, type ProjectGlance } from '../shared/projectGlance.js';
import {
  buildModerationChecks,
  buildModerationPrompt,
  combineSuggestion,
  parseModerationResponse,
  MODERATION_SCHEMA,
  type ModerationAiView,
  type ModerationReport,
} from '../shared/moderationReport.js';
import { buildFeedbackPrompt, parseFeedbackResponse, FEEDBACK_SCHEMA, type StudentFeedback } from '../shared/studentFeedback.js';

// Every action here calls a paid model, so each signed-in user gets a fixed number
// of model calls an hour. Saved results are returned before a limiter is
// consulted, so reading one never costs one of those calls.
// (Per-instance best-effort — see api/_lib/rateLimit.ts.)
const MODEL_CALLS_PER_HOUR = 30;
const describeLimiter = createRateLimiter(MODEL_CALLS_PER_HOUR, 60 * 60 * 1000);
const glanceLimiter = createRateLimiter(MODEL_CALLS_PER_HOUR, 60 * 60 * 1000);
// Moderation reports: a student triggers one per submission or edit, an admin may re-run.
const moderationLimiter = createRateLimiter(20, 60 * 60 * 1000);
// Student feedback: written at submission and after edits, so the same budget.
const feedbackLimiter = createRateLimiter(20, 60 * 60 * 1000);

const REPO_FULL_NAME_RE = /^[A-Za-z0-9_.-]{1,120}\/[A-Za-z0-9_.-]{1,120}$/;
const PROJECT_ID_RE = /^[A-Za-z0-9_-]{1,128}$/;

const TRY_AGAIN_LATER = 'The AI service is busy right now. Please try again in a moment.';

/** Verifies the Firebase ID token, or answers the request with the right error and returns null. */
async function requireSignIn(req: any, res: any, message: string): Promise<string | null> {
  const { verifyAuth, AuthError } = await import('./_lib/admin.js');
  try {
    const auth = await verifyAuth(req);
    return auth.uid;
  } catch (err: any) {
    const status = err instanceof AuthError ? err.status : err?.status || 401;
    res.status(status).json({ error: message });
    return null;
  }
}

// ─────────────────────────────────────────────────────────────
// "Draft with AI" in the submit form: { action: 'describe', repoFullName, title?, techStack? }
// The README and repo metadata are read here on the server, so the only text the
// client contributes is two short hints about the form it is filling.
// ─────────────────────────────────────────────────────────────
async function handleDescribe(req: any, res: any, body: any) {
  const uid = await requireSignIn(req, res, 'Sign in to draft a description with AI.');
  if (!uid) return;

  if (!describeLimiter.check(uid)) {
    return res.status(429).json({ error: 'Too many AI drafts this hour. Please try again later.' });
  }

  const repoFullName = typeof body?.repoFullName === 'string' ? body.repoFullName.trim() : '';
  if (!REPO_FULL_NAME_RE.test(repoFullName)) {
    return res.status(400).json({ error: 'repoFullName must look like "owner/repo".' });
  }
  const [owner, repo] = repoFullName.split('/');

  const provider = resolveAiProvider();
  if (!provider) {
    return res.status(503).json({ error: 'AI drafting is not configured on this deployment.' });
  }

  const { fetchServerRepoContext } = await import('./_lib/githubServer.js');
  const context = await fetchServerRepoContext(owner, repo);

  const title = typeof body?.title === 'string' ? body.title : '';
  const techStack = typeof body?.techStack === 'string' ? body.techStack : '';

  if (!context.readme && !context.description && !title.trim() && !techStack.trim()) {
    return res.status(422).json({
      error: 'Could not read that repository. Check the repo is public and has a README, or describe it yourself.',
    });
  }

  const prompt = buildProjectSummaryPrompt({
    repoFullName,
    title,
    repoDescription: context.description,
    readmeExcerpt: context.readme ?? undefined,
    language: context.language,
    topics: context.topics,
    techStack,
  });

  try {
    const text = await generateStructuredJson({
      prompt,
      jsonSchema: {
        name: 'project_summary',
        properties: {
          description: { type: 'string' },
          summary: { type: 'string' },
        },
        required: ['description', 'summary'],
      },
      maxOutputTokens: 1024,
    });

    const parsed = parseProjectSummaryResponse(text);
    if (!parsed) {
      console.error('Describe: model returned an unusable payload');
      return res.status(503).json({ error: TRY_AGAIN_LATER });
    }

    return res.status(200).json({
      ...parsed,
      usedReadme: Boolean(context.readme),
    });
  } catch (error: any) {
    if (error instanceof AiNotConfiguredError) {
      return res.status(503).json({ error: error.message });
    }
    console.error('Describe: AI call failed:', error);
    return res.status(503).json({ error: TRY_AGAIN_LATER });
  }
}

// ─────────────────────────────────────────────────────────────
// "At a glance" on a project page (issue #98, part 3): { action: 'glance', projectId }
//
// A neutral summary of what the project is and how it's built, written once per
// version of the project and saved. It's written when the student submits or edits,
// and otherwise the first time a signed-in visitor opens the page. Signed-out
// visitors get the saved one, or nothing, and never cause a model call.
//
// Public projects' summaries are public. Before approval (or while suspended) only
// the author and admins get it, and for anyone else the project "doesn't exist".
// ─────────────────────────────────────────────────────────────
async function handleGlance(req: any, res: any, body: any) {
  const projectId = typeof body?.projectId === 'string' ? body.projectId.trim() : '';
  if (!PROJECT_ID_RE.test(projectId)) {
    return res.status(400).json({ error: 'projectId is required.' });
  }

  const { verifyAuth, hasServiceAccountCredentials, getAdminDb, isAdminCaller } = await import('./_lib/admin.js');
  if (!hasServiceAccountCredentials()) {
    console.error('[glance] Firebase Admin credentials are not configured.');
    return res.status(503).json({ error: 'Project summaries are temporarily unavailable.' });
  }

  // Signing in is optional here: it only decides whether a missing summary gets written.
  let token: Awaited<ReturnType<typeof verifyAuth>> | null = null;
  try {
    token = await verifyAuth(req);
  } catch {
    token = null;
  }

  const { moderationContentHash } = await import('./_lib/moderation.js');
  const { readSavedGlance, saveGlance } = await import('./_lib/projectGlance.js');
  const db = getAdminDb();

  let project: Record<string, any>;
  let saved: ProjectGlance | null;
  try {
    const [snap, savedGlance] = await Promise.all([
      db.collection('projects').doc(projectId).get(),
      readSavedGlance(db, projectId),
    ]);
    project = (snap.exists ? snap.data() : null) || {};
    saved = savedGlance;
    const isPublic = project.approvalStatus === 'approved' && project.isSuspended !== true;
    const isAuthor = !!token && project.authorUid === token.uid;
    // Same answer for a missing project and one the caller can't see yet.
    if (!snap.exists || (!isPublic && !isAuthor && !(token && (await isAdminCaller(token, db))))) {
      return res.status(404).json({ error: 'Project not found.' });
    }
  } catch (err) {
    console.error('[glance] could not read the project:', err);
    return res.status(503).json({ error: 'Project summaries are temporarily unavailable.' });
  }

  const contentHash = moderationContentHash(project);
  if (saved && saved.contentHash === contentHash) {
    return res.status(200).json({ glance: saved, cached: true });
  }

  // Out of date or missing from here on. An older summary is better than none
  // whenever a new one can't be written.
  const fallback = (status: number, error: string) =>
    saved ? res.status(200).json({ glance: saved, stale: true }) : res.status(status).json({ error });

  if (!token) {
    // Not an error for the page: there's just nothing to show yet.
    return res.status(200).json(saved ? { glance: saved, stale: true } : { glance: null });
  }
  if (!glanceLimiter.check(token.uid)) {
    return fallback(429, 'Too many AI requests this hour. Please try again later.');
  }
  const provider = resolveAiProvider();
  if (!provider) {
    return fallback(503, 'Project summaries are not set up on this deployment.');
  }

  // The README says what the project does and how it's built. Never throws.
  const { parseRepo } = await import('./_lib/commitDigest.js');
  const repo = parseRepo(project.repoUrl);
  let readme: string | null = null;
  let repoDescription: string | null = null;
  if (repo) {
    const { fetchServerRepoContext } = await import('./_lib/githubServer.js');
    const context = await fetchServerRepoContext(repo.owner, repo.repo);
    readme = context.readme;
    repoDescription = context.description;
  }

  try {
    const text = await generateStructuredJson({
      prompt: buildGlancePrompt({
        title: project.title,
        description: project.description,
        techStack: project.techStack,
        category: project.category,
        repoDescription,
        readme,
      }),
      jsonSchema: GLANCE_SCHEMA,
      maxOutputTokens: 1024,
    });
    const parsed = parseGlanceResponse(text);
    if (!parsed) throw new Error('model returned an unusable payload');

    const glance: ProjectGlance = {
      ...parsed,
      contentHash,
      model: provider.model,
      provider: provider.name,
      generatedAt: new Date().toISOString(),
    };
    await saveGlance(db, projectId, glance);
    return res.status(200).json({ glance, cached: false });
  } catch (err) {
    console.error('[glance] AI call failed:', err);
    return fallback(503, TRY_AGAIN_LATER);
  }
}

// ─────────────────────────────────────────────────────────────
// Moderation report (issue #98): { action: 'moderate', projectId, refresh? }
//
// Sent by the student's browser right after they submit or edit (so the report is
// ready before an admin looks), and by the Admin Queue when it shows a project.
// Plain-code checks come first; then the AI's view of safety, honesty and quality;
// then a suggested decision. Nothing is approved or rejected here: an admin decides.
//
// Only admins get the report back. The author's request just has it written: they
// get { ok: true } and never see what it says.
// ─────────────────────────────────────────────────────────────
async function handleModerate(req: any, res: any, body: any) {
  const projectId = typeof body?.projectId === 'string' ? body.projectId.trim() : '';
  if (!PROJECT_ID_RE.test(projectId)) {
    return res.status(400).json({ error: 'projectId is required.' });
  }

  const { verifyAuth, AuthError, hasServiceAccountCredentials, getAdminDb, isAdminCaller } = await import('./_lib/admin.js');
  let token: Awaited<ReturnType<typeof verifyAuth>>;
  try {
    token = await verifyAuth(req);
  } catch (err: any) {
    const status = err instanceof AuthError ? err.status : err?.status || 401;
    return res.status(status).json({ error: 'Sign in first.' });
  }
  if (!hasServiceAccountCredentials()) {
    console.error('[moderation] Firebase Admin credentials are not configured.');
    return res.status(503).json({ error: 'Moderation reports are temporarily unavailable.' });
  }

  const { moderationContentHash, readSavedReview, saveReview, gatherFacts } = await import('./_lib/moderation.js');
  const db = getAdminDb();

  let project: Record<string, any>;
  let isAdmin: boolean;
  let saved: ModerationReport | null;
  try {
    const [snap, admin, savedReview] = await Promise.all([
      db.collection('projects').doc(projectId).get(),
      isAdminCaller(token, db),
      readSavedReview(db, projectId),
    ]);
    project = (snap.exists ? snap.data() : null) || {};
    isAdmin = admin;
    saved = savedReview;
    // Same answer for a missing project and someone else's.
    if (!snap.exists || (!isAdmin && project.authorUid !== token.uid)) {
      return res.status(404).json({ error: 'Project not found.' });
    }
  } catch (err) {
    console.error('[moderation] could not read the project:', err);
    return res.status(503).json({ error: 'Moderation reports are temporarily unavailable.' });
  }

  const reply = (report: ModerationReport, extra: Record<string, unknown> = {}) =>
    isAdmin ? res.status(200).json({ report, ...extra }) : res.status(200).json({ ok: true });

  const contentHash = moderationContentHash(project);
  const current = !!saved && saved.contentHash === contentHash;
  // Only an admin can ask for a fresh report of an unchanged project.
  if (current && !(isAdmin && body?.refresh === true)) {
    return reply(saved!, { cached: true });
  }

  if (!moderationLimiter.check(token.uid)) {
    if (isAdmin && saved) return reply(saved, { stale: !current });
    return res.status(429).json({ error: 'Too many checks this hour. Please try again later.' });
  }

  const gathered = await gatherFacts(db, projectId, project);
  const checks = buildModerationChecks(gathered.facts);

  // The AI's view is optional: without it the report still has the facts.
  const provider = resolveAiProvider();
  let ai: ModerationAiView | null = null;
  if (provider) {
    try {
      const text = await generateStructuredJson({
        prompt: buildModerationPrompt({
          title: project.title,
          description: project.description,
          techStack: project.techStack,
          category: project.category,
          repoFullName: gathered.facts.repoFullName,
          repoDescription: gathered.repoDescription,
          topLevelFiles: gathered.topLevelFiles,
          readme: gathered.readme,
        }),
        jsonSchema: MODERATION_SCHEMA,
        maxOutputTokens: 1024,
      });
      ai = parseModerationResponse(text);
      if (!ai) console.error('[moderation] model returned an unusable payload');
    } catch (err) {
      console.error('[moderation] AI call failed:', err);
    }
  }

  const report: ModerationReport = {
    checks,
    ai,
    suggestion: combineSuggestion(checks, ai),
    contentHash,
    model: ai && provider ? provider.model : null,
    provider: ai && provider ? provider.name : null,
    generatedAt: new Date().toISOString(),
  };
  await saveReview(db, projectId, report);
  return reply(report, { cached: false });
}

// ─────────────────────────────────────────────────────────────
// Private feedback for the student (issue #98, part 2): { action: 'feedback', projectId }
//
// Sent by the student's browser right after they submit or edit, and by the project
// page when its author (or an admin) opens it. Honest advice on what would make the
// project stronger, written once per version of the project and reused. Only the
// author and admins get it; for anyone else the project "doesn't exist".
// ─────────────────────────────────────────────────────────────
async function handleFeedback(req: any, res: any, body: any) {
  const projectId = typeof body?.projectId === 'string' ? body.projectId.trim() : '';
  if (!PROJECT_ID_RE.test(projectId)) {
    return res.status(400).json({ error: 'projectId is required.' });
  }

  const { verifyAuth, AuthError, hasServiceAccountCredentials, getAdminDb, isAdminCaller } = await import('./_lib/admin.js');
  let token: Awaited<ReturnType<typeof verifyAuth>>;
  try {
    token = await verifyAuth(req);
  } catch (err: any) {
    const status = err instanceof AuthError ? err.status : err?.status || 401;
    return res.status(status).json({ error: 'Sign in to see feedback on your project.' });
  }
  if (!hasServiceAccountCredentials()) {
    console.error('[feedback] Firebase Admin credentials are not configured.');
    return res.status(503).json({ error: 'Feedback is temporarily unavailable.' });
  }

  const { moderationContentHash } = await import('./_lib/moderation.js');
  const { readSavedFeedback, saveFeedback } = await import('./_lib/studentFeedback.js');
  const db = getAdminDb();

  let project: Record<string, any>;
  let saved: StudentFeedback | null;
  try {
    const [snap, savedFeedback] = await Promise.all([
      db.collection('projects').doc(projectId).get(),
      readSavedFeedback(db, projectId),
    ]);
    project = (snap.exists ? snap.data() : null) || {};
    saved = savedFeedback;
    const isAuthor = snap.exists && project.authorUid === token.uid;
    // Same answer for a missing project and someone else's.
    if (!snap.exists || (!isAuthor && !(await isAdminCaller(token, db)))) {
      return res.status(404).json({ error: 'Project not found.' });
    }
  } catch (err) {
    console.error('[feedback] could not read the project:', err);
    return res.status(503).json({ error: 'Feedback is temporarily unavailable.' });
  }

  const contentHash = moderationContentHash(project);
  if (saved && saved.contentHash === contentHash) {
    return res.status(200).json({ feedback: saved, cached: true });
  }

  // Out of date or missing from here on. An older version is better than nothing
  // whenever a new one can't be written.
  const fallback = (status: number, error: string) =>
    saved ? res.status(200).json({ feedback: saved, stale: true }) : res.status(status).json({ error });

  if (!feedbackLimiter.check(token.uid)) {
    return fallback(429, 'Too many feedback requests this hour. Please try again later.');
  }
  const provider = resolveAiProvider();
  if (!provider) {
    return fallback(503, 'Feedback is not set up on this deployment.');
  }

  // The README makes the feedback specific ("explain how to run it"). Never throws.
  const { parseRepo } = await import('./_lib/commitDigest.js');
  const repo = parseRepo(project.repoUrl);
  let readme: string | null = null;
  let repoDescription: string | null = null;
  if (repo) {
    const { fetchServerRepoContext } = await import('./_lib/githubServer.js');
    const context = await fetchServerRepoContext(repo.owner, repo.repo);
    readme = context.readme;
    repoDescription = context.description;
  }

  try {
    const text = await generateStructuredJson({
      prompt: buildFeedbackPrompt({
        title: project.title,
        description: project.description,
        techStack: project.techStack,
        category: project.category,
        repoFullName: repo ? `${repo.owner}/${repo.repo}` : null,
        repoDescription,
        readme,
      }),
      jsonSchema: FEEDBACK_SCHEMA,
      maxOutputTokens: 1024,
    });
    const parsed = parseFeedbackResponse(text);
    if (!parsed) throw new Error('model returned an unusable payload');

    const feedback: StudentFeedback = {
      ...parsed,
      contentHash,
      model: provider.model,
      provider: provider.name,
      generatedAt: new Date().toISOString(),
    };
    await saveFeedback(db, projectId, feedback);
    return res.status(200).json({ feedback, cached: false });
  } catch (err) {
    console.error('[feedback] AI call failed:', err);
    return fallback(503, TRY_AGAIN_LATER);
  }
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const body = typeof req.body === 'string'
    ? (() => { try { return JSON.parse(req.body); } catch { return null; } })()
    : req.body;

  if (body?.action === 'describe') {
    return handleDescribe(req, res, body);
  }
  if (body?.action === 'moderate') {
    return handleModerate(req, res, body);
  }
  if (body?.action === 'feedback') {
    return handleFeedback(req, res, body);
  }
  if (body?.action === 'glance') {
    return handleGlance(req, res, body);
  }
  return res.status(400).json({ error: 'Unknown action.' });
}
