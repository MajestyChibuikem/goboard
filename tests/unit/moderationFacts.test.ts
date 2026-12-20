import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { gatherFacts, moderationContentHash } from '../../api/_lib/moderation';

// What plain code learns about a submission from GitHub and its demo link. fetch is
// faked; Firestore is a small stand-in with the user and the duplicate queries.

type Route = { status: number; body?: unknown; text?: string };

function stubFetch(routes: Record<string, Route>) {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    const key = Object.keys(routes).find((k) => url.startsWith(k));
    const r = key ? routes[key] : { status: 404 };
    return {
      ok: r.status >= 200 && r.status < 300,
      status: r.status,
      json: async () => r.body,
      text: async () => r.text ?? '',
      body: { cancel: async () => {} },
    } as unknown as Response;
  });
  return calls;
}

function fakeDb(opts: { user?: Record<string, any>; approvedSameRepo?: Array<{ id: string; title: string }> } = {}) {
  const docsFor = (rows: Array<{ id: string; title: string }>) =>
    rows.map((r) => ({ id: r.id, data: () => ({ title: r.title, approvalStatus: 'approved' }) }));
  return {
    collection: (name: string) => ({
      doc: () => ({
        get: async () =>
          name === 'users' && opts.user ? { exists: true, data: () => opts.user } : { exists: false, data: () => undefined },
      }),
      where: (field: string) => ({
        limit: () => ({
          get: async () => ({ docs: field === 'repoUrl' ? docsFor(opts.approvedSameRepo || []) : [] }),
        }),
      }),
    }),
  } as any;
}

const API = 'https://api.github.com/repos/alice/shuttle';

const repoMeta = (over: Record<string, unknown> = {}) => ({
  full_name: 'alice/shuttle',
  private: false,
  fork: false,
  size: 120,
  pushed_at: '2026-12-18T12:00:00Z',
  description: 'Shuttle ETAs',
  owner: { login: 'alice' },
  ...over,
});

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const PROJECT = {
  title: 'Shuttle',
  repoUrl: 'https://github.com/alice/shuttle',
  demoUrl: 'https://shuttle.example.com',
  authorUid: 'alice-uid',
};

describe('gathering the facts', () => {
  it("reads ownership, commits, README, files and the demo link for the student's own repo", async () => {
    const calls = stubFetch({
      [`${API}/contributors`]: { status: 200, body: [{ login: 'Alice', contributions: 30 }, { login: 'bob', contributions: 10 }] },
      [`${API}/contents`]: { status: 200, body: [{ name: 'src' }, { name: 'README.md' }] },
      [`${API}/readme`]: { status: 200, text: '# Shuttle' },
      [API]: { status: 200, body: repoMeta() },
      'https://shuttle.example.com': { status: 200 },
    });
    const { facts, readme, topLevelFiles } = await gatherFacts(fakeDb({ user: { githubUsernameLower: 'alice' } }), 'p1', PROJECT);

    expect(facts).toMatchObject({
      repoFound: true,
      submitterLogin: 'alice',
      submitterIsOwner: true,
      submitterIsContributor: true,
      totalCommits: 40,
      submitterCommits: 30,
      hasReadme: true,
      demoStatus: 'ok',
      duplicateOf: [],
    });
    expect(readme).toBe('# Shuttle');
    expect(topLevelFiles).toEqual(['src', 'README.md']);
    // The demo link is opened without following redirects.
    expect(calls.find((c) => c.url.startsWith('https://shuttle.example.com'))?.init?.redirect).toBe('manual');
  });

  it('a 404 from GitHub means missing or private', async () => {
    stubFetch({ [API]: { status: 404 } });
    const { facts } = await gatherFacts(fakeDb(), 'p1', { ...PROJECT, demoUrl: '' });
    expect(facts).toMatchObject({ repoFound: false, githubUnavailable: false });
  });

  it('a GitHub outage or rate limit is "unknown", not "missing"', async () => {
    stubFetch({ [API]: { status: 403 } });
    const { facts } = await gatherFacts(fakeDb(), 'p1', { ...PROJECT, demoUrl: '' });
    expect(facts.githubUnavailable).toBe(true);
  });

  it('records forks, templates, and a submitter with no part in the repo', async () => {
    stubFetch({
      [`${API}/contributors`]: { status: 200, body: [{ login: 'someone', contributions: 50 }] },
      [`${API}/contents`]: { status: 200, body: [] },
      [`${API}/readme`]: { status: 404 },
      [API]: {
        status: 200,
        body: repoMeta({ fork: true, parent: { full_name: 'someone/tutorial' }, template_repository: { full_name: 'org/starter' } }),
      },
    });
    const { facts } = await gatherFacts(fakeDb({ user: { githubUsernameLower: 'carol' } }), 'p1', { ...PROJECT, demoUrl: '' });
    expect(facts).toMatchObject({
      isFork: true,
      forkParent: 'someone/tutorial',
      fromTemplate: 'org/starter',
      submitterIsOwner: false,
      submitterIsContributor: false,
      submitterCommits: 0,
    });
  });

  it("doesn't open a demo link that points inside a network", async () => {
    const calls = stubFetch({ [API]: { status: 404 } });
    const { facts } = await gatherFacts(fakeDb(), 'p1', { ...PROJECT, demoUrl: 'http://169.254.169.254/latest/meta-data' });
    expect(facts.demoStatus).toBe('unsafe');
    expect(calls.some((c) => c.url.includes('169.254'))).toBe(false);
  });

  it('finds an approved project that already links the same repo', async () => {
    stubFetch({
      [`${API}/contributors`]: { status: 200, body: [] },
      [`${API}/contents`]: { status: 200, body: [] },
      [`${API}/readme`]: { status: 200, text: '# x' },
      [API]: { status: 200, body: repoMeta() },
    });
    const { facts } = await gatherFacts(
      fakeDb({ approvedSameRepo: [{ id: 'p9', title: 'Shuttle v1' }, { id: 'p1', title: 'This one' }] }),
      'p1',
      { ...PROJECT, demoUrl: '' }
    );
    expect(facts.duplicateOf).toEqual([{ id: 'p9', title: 'Shuttle v1' }]);
  });

  it('a project with no repo link has nothing to fetch from GitHub', async () => {
    const calls = stubFetch({});
    const { facts } = await gatherFacts(fakeDb(), 'p1', { title: 'x', demoUrl: '' });
    expect(facts.repoLinked).toBe(false);
    expect(calls).toEqual([]);
  });
});

describe('the content hash', () => {
  it('changes when anything the report reads changes, and not for tech stack order', () => {
    const base = { title: 'A', description: 'B', techStack: ['React', 'Node'], repoUrl: 'r', demoUrl: 'd' };
    const h = moderationContentHash(base);
    expect(moderationContentHash({ ...base, techStack: ['Node', 'React'] })).toBe(h);
    expect(moderationContentHash({ ...base, repoUrl: 'r2' })).not.toBe(h);
    expect(moderationContentHash({ ...base, demoUrl: 'd2' })).not.toBe(h);
    expect(moderationContentHash({ ...base, description: 'B2' })).not.toBe(h);
  });
});
