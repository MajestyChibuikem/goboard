import { describe, it, expect, vi, beforeEach } from 'vitest';

// The event handlers and server helpers are replaced with stand-ins, so this checks
// only how /api/xp-event routes an event and handles a handler's failure.
const calls: string[] = [];
const handler = (name: string) => async (ctx: any) => {
  calls.push(name);
  if (ctx.type === 'DAILY_LOGIN' && ctx.req.body.fail) throw new Error('boom');
  return ctx.res.status(200).json({ handledBy: name, caller: ctx.callerUid });
};

vi.doMock('../../api/_lib/xpEvents/projects.js', () => ({
  handleProjectSubmitted: handler('handleProjectSubmitted'),
  handleProjectApproved: handler('handleProjectApproved'),
  handleProjectUpdateOrStatus: handler('handleProjectUpdateOrStatus'),
}));
vi.doMock('../../api/_lib/xpEvents/votes.js', () => ({
  handleVoteCast: handler('handleVoteCast'),
  handleWritingVoteCast: handler('handleWritingVoteCast'),
}));
vi.doMock('../../api/_lib/xpEvents/comments.js', () => ({ handleCommentPosted: handler('handleCommentPosted') }));
vi.doMock('../../api/_lib/xpEvents/writings.js', () => ({
  handleWritingSubmitted: handler('handleWritingSubmitted'),
  handleWritingApproved: handler('handleWritingApproved'),
}));
vi.doMock('../../api/_lib/xpEvents/activity.js', () => ({
  handleDailyLogin: handler('handleDailyLogin'),
  handleGithubSync: handler('handleGithubSync'),
}));
vi.doMock('../../api/_lib/xpEvents/onboarding.js', () => ({
  handleOnboardingCompleted: handler('handleOnboardingCompleted'),
  handleOnboardingSkipped: handler('handleOnboardingSkipped'),
}));
vi.doMock('../../api/_lib/xpEvents/reconcile.js', () => ({ handleReconcileXp: handler('handleReconcileXp') }));

vi.doMock('../../api/_lib/admin.js', () => ({
  getAdminDb: () => ({}),
  verifyAuth: async () => ({ uid: 'caller-1', signInProvider: 'google.com', identities: {} }),
  hasServiceAccountCredentials: () => true,
  getVerifiedGitHubId: () => null,
  isAdminCaller: async () => false,
}));
vi.doMock('../../api/_lib/xpRules.js', () => ({ XP_VALUES: {}, XP_LIMITS: {}, hasRewardableOnboarding: () => false }));
vi.doMock('../../api/_lib/ledger.js', () => ({
  getTodayString: () => '2026-12-12',
  readXpGrantState: async () => ({}),
  applyXpGrantInTransaction: () => {},
  XpTransactionAccumulator: class {},
}));
vi.doMock('../../api/_lib/githubServer.js', () => ({ fetchServerGitHubBundle: async () => null }));
vi.doMock('firebase-admin/firestore', () => ({ FieldValue: {} }));

function fakeRes() {
  const res: any = { statusCode: 0, body: undefined };
  res.status = (code: number) => ((res.statusCode = code), res);
  res.json = (body: unknown) => ((res.body = body), res);
  return res;
}

async function send(body: Record<string, unknown>) {
  const { default: xpEvent } = await import('../../api/xp-event');
  const res = fakeRes();
  await xpEvent({ method: 'POST', body, headers: {} }, res);
  return res;
}

beforeEach(() => {
  calls.length = 0;
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('/api/xp-event routing', () => {
  it.each([
    ['PROJECT_SUBMITTED', 'handleProjectSubmitted'],
    ['PROJECT_APPROVED', 'handleProjectApproved'],
    ['VOTE_CAST', 'handleVoteCast'],
    ['COMMENT_POSTED', 'handleCommentPosted'],
    ['WRITING_SUBMITTED', 'handleWritingSubmitted'],
    ['WRITING_APPROVED', 'handleWritingApproved'],
    ['WRITING_VOTE_CAST', 'handleWritingVoteCast'],
    ['DAILY_LOGIN', 'handleDailyLogin'],
    ['GITHUB_SYNC', 'handleGithubSync'],
    ['ONBOARDING_COMPLETED', 'handleOnboardingCompleted'],
    ['ONBOARDING_SKIPPED', 'handleOnboardingSkipped'],
    ['RECONCILE_XP', 'handleReconcileXp'],
    ['PROJECT_UPDATE_POSTED', 'handleProjectUpdateOrStatus'],
    ['PROJECT_STATUS_CHANGED', 'handleProjectUpdateOrStatus'],
  ])('sends %s to %s with the verified caller', async (type, expected) => {
    const res = await send({ type });
    expect(calls).toEqual([expected]);
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ handledBy: expected, caller: 'caller-1' });
  });

  it('answers 400 for an unknown event type', async () => {
    const res = await send({ type: 'NOT_A_THING' });
    expect(res.statusCode).toBe(400);
    expect(calls).toEqual([]);
  });

  it('answers 500 when a handler fails, as before the split', async () => {
    const res = await send({ type: 'DAILY_LOGIN', fail: true });
    expect(res.statusCode).toBe(500);
    expect(res.body).toEqual({ error: 'XP event could not be processed. Please retry.' });
  });
});
