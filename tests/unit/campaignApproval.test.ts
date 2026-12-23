import { describe, it, expect, vi, beforeEach } from 'vitest';

// Approving a campaign entry pays XP, so this runs the real endpoint and the real XP
// ledger against a small in-memory database. Only sign-in is replaced.
type Doc = Record<string, any>;
let data: Record<string, Record<string, Doc>>;
let isAdmin = true;

const col = (name: string) => (data[name] ||= {});
const snapOf = (name: string, id: string) => ({ id, exists: id in col(name), data: () => col(name)[id] });
const refOf = (name: string, id: string) => ({ name, id, get: async () => snapOf(name, id) });
const db = {
  collection: (name: string) => ({
    doc: (id: string) => refOf(name, id),
    where: (field: string, _op: string, value: string) => ({
      get: async () => ({
        docs: Object.keys(col(name)).filter((id) => col(name)[id][field]?.includes(value)).map((id) => snapOf(name, id)),
      }),
    }),
  }),
  runTransaction: async (fn: any) => {
    let wrote = false;
    const write = (ref: any, v: Doc) => {
      wrote = true;
      col(ref.name)[ref.id] = { ...col(ref.name)[ref.id], ...v };
    };
    return fn({
      get: async (ref: any) => {
        if (wrote) throw new Error('Firestore transactions require all reads before all writes');
        return snapOf(ref.name, ref.id);
      },
      set: write,
      update: write,
      create: write,
    });
  },
};

vi.doMock('../../api/_lib/admin.js', () => ({
  getAdminDb: () => db,
  verifyAuth: async () => ({ uid: 'admin' }),
  hasServiceAccountCredentials: () => true,
  getVerifiedGitHubId: () => null,
  isAdminCaller: async () => isAdmin,
}));

async function approve(submissionId = 's1') {
  const { default: questCheck } = await import('../../api/quest-check');
  const res: any = { statusCode: 0, setHeader: () => {} };
  res.status = (code: number) => ((res.statusCode = code), res);
  res.json = (body: unknown) => ((res.body = body), res);
  await questCheck({ method: 'POST', headers: {}, body: { action: 'approve_campaign_submission', submissionId } }, res);
  return res;
}

const paidTo = () => Object.values(col('xpLedger')).map((l) => l.userId).sort();
const team = (over: Doc = {}): Doc => ({
  campaignId: 'c1',
  authorUid: 'ada',
  teamSize: 'team',
  memberUids: ['ada', 'chidi', 'ngozi'],
  memberNames: { ada: '@ada', chidi: '@chidi', ngozi: '@ngozi' },
  status: 'pending',
  ...over,
});

beforeEach(() => {
  isAdmin = true;
  const users = Object.fromEntries(['admin', 'ada', 'chidi', 'ngozi'].map((u) => [u, { xp: 100, seasonXp: 100 }]));
  data = { users, campaignSubmissions: { s1: team() } };
});

describe('approving a campaign entry', () => {
  it('pays every team member once', async () => {
    const res = await approve();
    expect(res.statusCode).toBe(200);
    expect(paidTo()).toEqual(['ada', 'chidi', 'ngozi']);
    expect(data.campaignSubmissions.s1.status).toBe('approved');

    await approve();
    expect(paidTo()).toEqual(['ada', 'chidi', 'ngozi']);
  });

  it('still pays solo students and duos', async () => {
    data.campaignSubmissions.s1 = { campaignId: 'c1', authorUid: 'ada', teamSize: 'duo', partnerUid: 'chidi', status: 'pending' };
    await approve();
    expect(paidTo()).toEqual(['ada', 'chidi']);
  });

  it('ignores a member list on an entry that is not a team', async () => {
    data.campaignSubmissions.s1 = team({ teamSize: 'solo' });
    await approve();
    expect(paidTo()).toEqual(['ada']);
  });

  it('refuses a student who is already on another approved team in the campaign', async () => {
    data.campaignSubmissions.s2 = team({ authorUid: 'x', memberUids: ['x', 'chidi'], status: 'approved' });
    const res = await approve();
    expect(res.statusCode).toBe(409);
    expect(res.body.error).toMatch(/@chidi is already on another approved team/);
    expect(paidTo()).toEqual([]);

    // A different campaign is fine.
    data.campaignSubmissions.s2.campaignId = 'c0';
    expect((await approve()).statusCode).toBe(200);
  });

  it('refuses oversized teams and people who are not admins', async () => {
    data.campaignSubmissions.s1 = team({ memberUids: ['a', 'b', 'c', 'd', 'e', 'f'] });
    expect((await approve()).statusCode).toBe(400);
    isAdmin = false;
    expect((await approve()).statusCode).toBe(403);
    expect(paidTo()).toEqual([]);
  });
});
