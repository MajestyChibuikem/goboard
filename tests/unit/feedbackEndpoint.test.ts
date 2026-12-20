import { describe, it, expect, vi, beforeEach } from 'vitest';

// { action: 'feedback' } on /api/insight (issue #98, part 2): private feedback that
// only the project's author and admins get.

const verifyAuth = vi.fn();
const isAdminCaller = vi.fn();
const hasServiceAccountCredentials = vi.fn();
const getAdminDb = vi.fn();
const generateStructuredJson = vi.fn();
const resolveAiProvider = vi.fn();
const fetchServerRepoContext = vi.fn();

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

vi.mock('../../api/_lib/githubServer.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../api/_lib/githubServer')>()),
  fetchServerRepoContext: (...a: unknown[]) => fetchServerRepoContext(...a),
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

const modelAnswer = JSON.stringify({
  strengths: 'The idea is clear.',
  improvement1: 'Explain how to run it.',
  improvement2: '',
  improvement3: '',
  nextStep: 'Add a setup section to the README.',
});

function fakeDb(projects: Record<string, Record<string, any>>) {
  const store: Record<string, Record<string, any>> = { projects: { ...projects }, projectFeedback: {} };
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

async function feedback(uid: string | undefined, extra: Record<string, unknown> = {}) {
  const res = mockRes();
  await handler(
    {
      method: 'POST',
      headers: uid ? { authorization: `Bearer token-${uid}` } : {},
      body: { action: 'feedback', projectId: 'p1', ...extra },
    },
    res
  );
  return res;
}

let store: Record<string, Record<string, any>>;

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  hasServiceAccountCredentials.mockReturnValue(true);
  verifyAuth.mockImplementation(async (req: any) => {
    if (!req.headers.authorization) throw new AuthError('missing token');
    return { uid: String(req.headers.authorization).replace('Bearer token-', ''), admin: false, identities: {} };
  });
  isAdminCaller.mockImplementation(async (token: any) => token.uid.startsWith('admin'));
  resolveAiProvider.mockReturnValue({ name: 'groq', model: 'openai/gpt-oss-120b', apiKey: 'k' });
  generateStructuredJson.mockResolvedValue(modelAnswer);
  fetchServerRepoContext.mockResolvedValue({ readme: '# Shuttle', description: 'ETAs', language: 'TypeScript', topics: [] });
  const fake = fakeDb({ p1: PROJECT });
  store = fake.store;
  getAdminDb.mockReturnValue(fake.db);
});

describe('who can see feedback', () => {
  it('needs a signed-in user', async () => {
    const res = await feedback(undefined);
    expect(res.statusCode).toBe(401);
    expect(generateStructuredJson).not.toHaveBeenCalled();
  });

  it("another student gets the same answer as for a missing project, and nothing is written", async () => {
    const res = await feedback('bob');
    expect(res.statusCode).toBe(404);
    expect(generateStructuredJson).not.toHaveBeenCalled();
    expect(store.projectFeedback.p1).toBeUndefined();
  });

  it('the author gets it, written from the project and its README', async () => {
    const res = await feedback('alice');
    expect(res.statusCode).toBe(200);
    expect(res.body.cached).toBe(false);
    expect(res.body.feedback).toMatchObject({
      strengths: 'The idea is clear.',
      improvements: ['Explain how to run it.'],
      nextStep: 'Add a setup section to the README.',
      model: 'openai/gpt-oss-120b',
    });
    expect(fetchServerRepoContext).toHaveBeenCalledWith('alice', 'shuttle');
    expect(generateStructuredJson.mock.calls[0][0].prompt).toContain('# Shuttle');
    expect(store.projectFeedback.p1.strengths).toBe('The idea is clear.');
  });

  it('an admin gets the same saved feedback without a new AI call', async () => {
    await feedback('alice');
    const res = await feedback('admin-1');
    expect(res.statusCode).toBe(200);
    expect(res.body.cached).toBe(true);
    expect(generateStructuredJson).toHaveBeenCalledTimes(1);
  });
});

describe('when it is written', () => {
  it('once per version of the project: unchanged means no new call, an edit means a new one', async () => {
    await feedback('alice');
    await feedback('alice');
    expect(generateStructuredJson).toHaveBeenCalledTimes(1);

    store.projects.p1 = { ...PROJECT, description: 'Live ETAs and a timetable.' };
    const res = await feedback('alice');
    expect(res.body.cached).toBe(false);
    expect(generateStructuredJson).toHaveBeenCalledTimes(2);
  });

  it("a project with no repo link still gets feedback, without asking GitHub", async () => {
    store.projects.p1 = { ...PROJECT, repoUrl: '' };
    const res = await feedback('alice');
    expect(res.statusCode).toBe(200);
    expect(fetchServerRepoContext).not.toHaveBeenCalled();
  });
});

describe('when the AI fails', () => {
  it('older feedback is sent back, marked stale', async () => {
    await feedback('alice');
    store.projects.p1 = { ...PROJECT, title: 'Shuttle Tracker 2' };
    generateStructuredJson.mockRejectedValue(new Error('Groq request failed (503)'));
    const res = await feedback('alice');
    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({ stale: true, feedback: { strengths: 'The idea is clear.' } });
  });

  it('with nothing saved, it says to try again and saves nothing', async () => {
    generateStructuredJson.mockResolvedValue('{"strengths":""}');
    const res = await feedback('alice');
    expect(res.statusCode).toBe(503);
    expect(store.projectFeedback.p1).toBeUndefined();
  });

  it('with no AI configured, it says so', async () => {
    resolveAiProvider.mockReturnValue(null);
    const res = await feedback('alice');
    expect(res.statusCode).toBe(503);
    expect(res.body.error).toContain('not set up');
  });
});
