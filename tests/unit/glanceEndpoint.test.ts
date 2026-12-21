import { describe, it, expect, vi, beforeEach } from 'vitest';

// { action: 'glance' } on /api/insight (issue #98, part 3): the neutral "At a glance"
// summary on a project page. Public for public projects; written by signed-in
// callers only.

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
  approvalStatus: 'approved',
  authorUid: 'alice',
};

const modelAnswer = JSON.stringify({
  summary: 'A shuttle tracker for students.',
  builtWith: 'A React app with a Node.js API.',
  highlight1: 'Live arrival times',
  highlight2: '',
  highlight3: '',
});

function fakeDb(projects: Record<string, Record<string, any>>) {
  const store: Record<string, Record<string, any>> = { projects: { ...projects }, projectGlance: {} };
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

async function post(uid: string | undefined, body: Record<string, unknown>, method = 'POST') {
  const res = mockRes();
  await handler({ method, headers: uid ? { authorization: `Bearer token-${uid}` } : {}, body }, res);
  return res;
}
const glance = (uid?: string) => post(uid, { action: 'glance', projectId: 'p1' });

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

describe('the endpoint', () => {
  it('only takes POST, and only the actions it knows', async () => {
    expect((await post('alice', { action: 'glance', projectId: 'p1' }, 'GET')).statusCode).toBe(405);
    // Old pages asked for { projectId } with no action: that insight is gone.
    expect((await post('alice', { projectId: 'p1' })).statusCode).toBe(400);
    expect((await post('alice', { action: 'glance', projectId: '../x' })).statusCode).toBe(400);
    expect(generateStructuredJson).not.toHaveBeenCalled();
  });
});

describe('who gets a summary written', () => {
  it('a signed-in visitor of a public project, from the project and its README', async () => {
    const res = await glance('bob');
    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({
      cached: false,
      glance: { summary: 'A shuttle tracker for students.', highlights: ['Live arrival times'], model: 'openai/gpt-oss-120b' },
    });
    expect(fetchServerRepoContext).toHaveBeenCalledWith('alice', 'shuttle');
    expect(generateStructuredJson.mock.calls[0][0].prompt).toContain('# Shuttle');
    expect(store.projectGlance.p1.summary).toBe('A shuttle tracker for students.');
  });

  it('a signed-out visitor never causes a model call: they get nothing yet', async () => {
    const res = await glance(undefined);
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ glance: null });
    expect(generateStructuredJson).not.toHaveBeenCalled();
  });

  it('signed-out visitors get the saved one, without a model call', async () => {
    await glance('bob');
    const res = await glance(undefined);
    expect(res.body).toMatchObject({ cached: true, glance: { summary: 'A shuttle tracker for students.' } });
    expect(generateStructuredJson).toHaveBeenCalledTimes(1);
  });

  it('before approval only the author and admins get one; anyone else gets "not found"', async () => {
    store.projects.p1 = { ...PROJECT, approvalStatus: 'pending' };
    expect((await glance('bob')).statusCode).toBe(404);
    expect((await glance(undefined)).statusCode).toBe(404);
    expect(generateStructuredJson).not.toHaveBeenCalled();

    expect((await glance('alice')).statusCode).toBe(200);
    expect((await glance('admin-1')).body.cached).toBe(true);
  });

  it('a suspended project is hidden the same way', async () => {
    store.projects.p1 = { ...PROJECT, isSuspended: true };
    expect((await glance('bob')).statusCode).toBe(404);
  });

  it('a missing project is "not found"', async () => {
    delete store.projects.p1;
    expect((await glance('bob')).statusCode).toBe(404);
  });
});

describe('when it is written', () => {
  it('once per version of the project: unchanged means no new call, an edit means a new one', async () => {
    await glance('alice');
    await glance('bob');
    expect(generateStructuredJson).toHaveBeenCalledTimes(1);

    store.projects.p1 = { ...PROJECT, description: 'Live ETAs and a timetable.' };
    expect((await glance('bob')).body.cached).toBe(false);
    expect(generateStructuredJson).toHaveBeenCalledTimes(2);
  });

  it('after an edit, a signed-out visitor still sees the older one, marked stale', async () => {
    await glance('alice');
    store.projects.p1 = { ...PROJECT, title: 'Shuttle Tracker 2' };
    const res = await glance(undefined);
    expect(res.body).toMatchObject({ stale: true, glance: { summary: 'A shuttle tracker for students.' } });
  });

  it('a project with no repo link still gets one, without asking GitHub', async () => {
    store.projects.p1 = { ...PROJECT, repoUrl: '' };
    expect((await glance('alice')).statusCode).toBe(200);
    expect(fetchServerRepoContext).not.toHaveBeenCalled();
  });
});

describe('when the AI fails', () => {
  it('the older summary is sent back, marked stale', async () => {
    await glance('alice');
    store.projects.p1 = { ...PROJECT, title: 'Shuttle Tracker 2' };
    generateStructuredJson.mockRejectedValue(new Error('Groq request failed (503)'));
    const res = await glance('alice');
    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({ stale: true, glance: { summary: 'A shuttle tracker for students.' } });
  });

  it('with nothing saved, it says to try again and saves nothing', async () => {
    generateStructuredJson.mockResolvedValue('{"summary":""}');
    const res = await glance('alice');
    expect(res.statusCode).toBe(503);
    expect(store.projectGlance.p1).toBeUndefined();
  });

  it('with no AI configured, it says so', async () => {
    resolveAiProvider.mockReturnValue(null);
    const res = await glance('alice');
    expect(res.statusCode).toBe(503);
    expect(res.body.error).toContain('not set up');
  });
});
