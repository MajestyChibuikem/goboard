import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { RepoFacts } from '../../shared/moderationReport';

// { action: 'moderate' } on /api/insight (issue #98). The author's browser asks for a
// report right after submitting; admins read it in the Admin Queue.

const verifyAuth = vi.fn();
const isAdminCaller = vi.fn();
const hasServiceAccountCredentials = vi.fn();
const getAdminDb = vi.fn();
const generateStructuredJson = vi.fn();
const resolveAiProvider = vi.fn();
const gatherFacts = vi.fn();

class AuthError extends Error {
  status = 401;
}

vi.mock('../../api/_lib/admin.js', () => ({
  verifyAuth: (...a: unknown[]) => verifyAuth(...a),
  isAdminCaller: (...a: unknown[]) => isAdminCaller(...a),
  AuthError,
  hasServiceAccountCredentials: () => hasServiceAccountCredentials(),
  getAdminDb: () => getAdminDb(),
}));

vi.mock('../../api/_lib/aiProvider.js', () => ({
  resolveAiProvider: () => resolveAiProvider(),
  generateStructuredJson: (...a: unknown[]) => generateStructuredJson(...a),
  AiNotConfiguredError: class extends Error {},
}));

// Real hashing and storage; GitHub and the demo link are faked.
vi.mock('../../api/_lib/moderation.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../api/_lib/moderation')>()),
  gatherFacts: (...a: unknown[]) => gatherFacts(...a),
}));

import handler from '../../api/insight';

const PROJECT = {
  title: 'Shuttle Tracker',
  description: 'Live ETAs for campus shuttles.',
  techStack: ['React', 'Node.js'],
  category: 'Mobile App',
  repoUrl: 'https://github.com/alice/shuttle',
  approvalStatus: 'pending',
  authorUid: 'alice',
};

const GOOD_FACTS: RepoFacts = {
  repoLinked: true,
  repoFullName: 'alice/shuttle',
  repoFound: true,
  githubUnavailable: false,
  isFork: false,
  forkParent: null,
  fromTemplate: null,
  isEmpty: false,
  hasReadme: true,
  submitterLogin: 'alice',
  submitterIsOwner: true,
  submitterIsContributor: true,
  totalCommits: 40,
  submitterCommits: 36,
  lastPushAt: new Date().toISOString(),
  demoUrl: null,
  demoStatus: null,
  duplicateOf: [],
};

const modelAnswer = (over: Record<string, unknown> = {}) =>
  JSON.stringify({
    summary: 'Live shuttle ETAs.',
    safety: 'ok',
    safetyNote: '',
    honesty: 'ok',
    honestyNote: '',
    quality: 'ok',
    qualityNote: '',
    instructionsInRepo: 'no',
    decision: 'approve',
    reasonCodes: '',
    ...over,
  });

function fakeDb(projects: Record<string, Record<string, any>>) {
  const store: Record<string, Record<string, any>> = { projects: { ...projects }, projectReviews: {} };
  const db = {
    collection: (name: string) => ({
      doc: (id: string) => ({
        get: async () => {
          const data = store[name]?.[id];
          return data ? { exists: true, data: () => data } : { exists: false, data: () => undefined };
        },
        set: async (data: Record<string, any>) => {
          store[name] = store[name] || {};
          store[name][id] = data;
        },
      }),
    }),
  };
  return { db: db as any, store };
}

function mockRes() {
  const res: any = { statusCode: 0, body: undefined as any };
  res.status = (c: number) => ((res.statusCode = c), res);
  res.json = (d: any) => ((res.body = d), res);
  return res;
}

async function moderate(uid: string | undefined, extra: Record<string, unknown> = {}) {
  const res = mockRes();
  await handler(
    {
      method: 'POST',
      headers: uid ? { authorization: `Bearer token-${uid}` } : {},
      body: { action: 'moderate', projectId: 'p1', ...extra },
    },
    res
  );
  return res;
}

let store: Record<string, Record<string, any>>;

beforeEach(() => {
  vi.clearAllMocks();
  hasServiceAccountCredentials.mockReturnValue(true);
  verifyAuth.mockImplementation(async (req: any) => {
    if (!req.headers.authorization) throw new AuthError('missing token');
    return { uid: String(req.headers.authorization).replace('Bearer token-', ''), admin: false, identities: {} };
  });
  isAdminCaller.mockImplementation(async (token: any) => token.uid.startsWith('admin'));
  resolveAiProvider.mockReturnValue({ name: 'groq', model: 'openai/gpt-oss-120b', apiKey: 'k' });
  generateStructuredJson.mockResolvedValue(modelAnswer());
  gatherFacts.mockResolvedValue({ facts: GOOD_FACTS, readme: '# Shuttle', repoDescription: null, topLevelFiles: ['src'] });
  const fake = fakeDb({ p1: PROJECT });
  store = fake.store;
  getAdminDb.mockReturnValue(fake.db);
});

describe('who can ask for a report', () => {
  it('needs a signed-in user', async () => {
    const res = await moderate(undefined);
    expect(res.statusCode).toBe(401);
    expect(gatherFacts).not.toHaveBeenCalled();
  });

  it("a student who isn't the author gets the same answer as for a missing project", async () => {
    const res = await moderate('bob');
    expect(res.statusCode).toBe(404);
    expect(gatherFacts).not.toHaveBeenCalled();
  });

  it('rejects a malformed project id', async () => {
    const res = await moderate('alice', { projectId: '../users/x' });
    expect(res.statusCode).toBe(400);
  });
});

describe('the author (right after submitting)', () => {
  it('has the report written but never sees it', async () => {
    const res = await moderate('alice');
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ ok: true });
    expect(store.projectReviews.p1.suggestion.decision).toBe('approve');
    expect(generateStructuredJson).toHaveBeenCalledTimes(1);
  });

  it('asking again for an unchanged project does nothing new', async () => {
    await moderate('alice');
    await moderate('alice', { refresh: true }); // refresh is for admins only
    expect(generateStructuredJson).toHaveBeenCalledTimes(1);
  });

  it('an edit to the project writes a new report', async () => {
    await moderate('alice');
    store.projects.p1 = { ...PROJECT, description: 'Live ETAs and a timetable.' };
    await moderate('alice');
    expect(generateStructuredJson).toHaveBeenCalledTimes(2);
  });
});

describe('admins (the Admin Queue)', () => {
  it('get the full report: facts, the AI view and a suggestion', async () => {
    const res = await moderate('admin-1');
    expect(res.statusCode).toBe(200);
    expect(res.body.cached).toBe(false);
    expect(res.body.report.checks.find((c: any) => c.id === 'repo').text).toBe('alice/shuttle is public.');
    expect(res.body.report.ai.summary).toBe('Live shuttle ETAs.');
    expect(res.body.report.model).toBe('openai/gpt-oss-120b');
  });

  it("reuse the author's report, and can ask for a fresh one", async () => {
    await moderate('alice');
    const cached = await moderate('admin-1');
    expect(cached.body.cached).toBe(true);
    expect(generateStructuredJson).toHaveBeenCalledTimes(1);

    const fresh = await moderate('admin-1', { refresh: true });
    expect(fresh.body.cached).toBe(false);
    expect(generateStructuredJson).toHaveBeenCalledTimes(2);
  });

  it('see a missing repo as a reject suggestion even when the AI says approve', async () => {
    gatherFacts.mockResolvedValue({
      facts: { ...GOOD_FACTS, repoFound: false },
      readme: null,
      repoDescription: null,
      topLevelFiles: [],
    });
    const res = await moderate('admin-1');
    expect(res.body.report.suggestion).toMatchObject({ decision: 'reject', reasonCodes: ['repo_unreachable'] });
  });

  it('never get an approve suggestion for a README that addresses the AI', async () => {
    generateStructuredJson.mockResolvedValue(modelAnswer({ instructionsInRepo: 'yes' }));
    const res = await moderate('admin-1');
    expect(res.body.report.suggestion.decision).toBe('changes');
  });
});

describe('when the AI fails', () => {
  it('the report still has the facts, and says the AI checks did not run', async () => {
    generateStructuredJson.mockRejectedValue(new Error('Groq request failed (503)'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await moderate('admin-1');
    expect(res.statusCode).toBe(200);
    expect(res.body.report.ai).toBeNull();
    expect(res.body.report.model).toBeNull();
    expect(res.body.report.checks.length).toBeGreaterThan(0);
    expect(res.body.report.suggestion.notes[0]).toContain("didn't run");
  });

  it('an unusable answer is treated the same way', async () => {
    generateStructuredJson.mockResolvedValue('{"decision":"publish"}');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await moderate('admin-1');
    expect(res.body.report.ai).toBeNull();
  });

  it('with no AI configured, the facts are still checked', async () => {
    resolveAiProvider.mockReturnValue(null);
    const res = await moderate('admin-1');
    expect(res.statusCode).toBe(200);
    expect(generateStructuredJson).not.toHaveBeenCalled();
    expect(res.body.report.ai).toBeNull();
  });
});
