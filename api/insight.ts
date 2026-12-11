import { buildProjectSummaryPrompt, parseProjectSummaryResponse } from '../shared/projectSummary.js';
import { generateStructuredJson, resolveAiProvider, AiNotConfiguredError } from './_lib/aiProvider.js';

const REPO_FULL_NAME_RE = /^[A-Za-z0-9_.-]{1,120}\/[A-Za-z0-9_.-]{1,120}$/;

// Per-instance best-effort brake on the AI draft endpoint. Signed-in students get
// 30 drafts an hour; the limiter is the only thing standing between a loop and
// our AI quota, so keep it honest. (Not a hard guarantee across serverless
// instances — see api/_lib/rateLimit.ts.)
const describeLimiter = (async () => {
  const { createRateLimiter } = await import('./_lib/rateLimit.js');
  return createRateLimiter(30, 60 * 60 * 1000);
})();

async function handleDescribe(req: any, res: any, body: any) {
  // Auth: drafting costs money, so it requires a signed-in user.
  const { verifyAuth, AuthError } = await import('./_lib/admin.js');
  let uid: string;
  try {
    const auth = await verifyAuth(req);
    uid = auth.uid;
  } catch (err: any) {
    const status = err instanceof AuthError ? err.status : err?.status || 401;
    return res.status(status).json({ error: err?.message || 'Sign in to draft a description with AI.' });
  }

  const limiter = await describeLimiter;
  if (!limiter.check(uid)) {
    return res.status(429).json({ error: 'Too many AI drafts this hour. Please try again later.' });
  }

  const repoFullName = typeof body?.repoFullName === 'string' ? body.repoFullName.trim() : '';
  if (!REPO_FULL_NAME_RE.test(repoFullName)) {
    return res.status(400).json({ error: 'repoFullName must look like "owner/repo".' });
  }
  const [owner, repo] = repoFullName.split('/');

  if (!resolveAiProvider()) {
    return res.status(503).json({ error: 'AI drafting is not configured on this deployment.' });
  }

  // Pull the README and repo metadata server-side so the client cannot smuggle
  // arbitrary content into the prompt beyond its own repo.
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
      return res.status(502).json({ error: 'The AI returned an unusable draft. Please try again.' });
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
    return res.status(502).json({ error: 'The AI draft service is unavailable right now. Please try again later.' });
  }
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const body = typeof req.body === 'string'
    ? (() => { try { return JSON.parse(req.body); } catch { return null; } })()
    : req.body;

  // Signed-in "Draft with AI" for the project submission form.
  if (body?.action === 'describe') {
    return handleDescribe(req, res, body);
  }

  // The generic insight also calls a paid LLM, so it requires a signed-in user too.
  const { verifyAuth, AuthError } = await import('./_lib/admin.js');
  try {
    await verifyAuth(req);
  } catch (err: any) {
    const status = err instanceof AuthError ? err.status : err?.status || 401;
    return res.status(status).json({ error: 'Sign in to generate an AI insight.' });
  }

  if (!resolveAiProvider()) {
    return res.status(500).json({
      error: 'No AI provider is configured on the server. Set GROQ_API_KEY or GEMINI_API_KEY.'
    });
  }

  const { title, description, techStack, category } = body || {};
  if (!title || !description) {
    return res.status(400).json({ error: 'Title and description are required.' });
  }

  try {
    const prompt = `
      Analyze this student computer science project.
      Title: ${title}
      Description: ${description}
      Tech Stack: ${Array.isArray(techStack) ? techStack.join(', ') : techStack || ''}
      Category: ${category || 'Web Development'}

      Provide a JSON response with the following fields:
      1. review: A 2-sentence professional constructive review.
      2. impact: One sentence on the potential real-world impact or academic value.
      3. suggestion: One specific technical or feature suggestion for the next version.
    `;

    const text = await generateStructuredJson({
      prompt,
      jsonSchema: {
        name: 'project_insight',
        properties: {
          review: { type: 'string' },
          impact: { type: 'string' },
          suggestion: { type: 'string' },
        },
        required: ['review', 'impact', 'suggestion'],
      },
      maxOutputTokens: 1024,
    });

    return res.status(200).json(JSON.parse(text));
  } catch (error: any) {
    console.error('AI insight error:', error);
    return res.status(500).json({
      review: "Our AI analyst is currently offline. Great job on the project though!",
      impact: "This project likely addresses a key problem in its domain.",
      suggestion: "Consider documenting your API endpoints for better developer experience."
    });
  }
}
