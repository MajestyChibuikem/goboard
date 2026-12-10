import { describe, expect, it } from 'vitest';
import { XpTransactionAccumulator, type GrantXpReadState } from '../../api/_lib/ledger.ts';

// Minimal stand-ins for the Firestore Admin objects the accumulator touches.
const fakeDb: any = {
  collection: (name: string) => ({ doc: (id: string) => ({ path: `${name}/${id}` }) }),
};
function fakeTx() {
  const writes: Array<{ op: string; path: string; data: any }> = [];
  return {
    writes,
    set: (ref: any, data: any) => writes.push({ op: 'set', path: ref.path, data }),
    update: (ref: any, data: any) => writes.push({ op: 'update', path: ref.path, data }),
  };
}
const read = (grantAmount: number, countsTowardDailyCap: boolean, dailyTotal = 40): GrantXpReadState => ({
  alreadyGranted: false,
  userExists: true,
  dailyTotal,
  grantAmount,
  countsTowardDailyCap,
  currentXp: 0,
  currentSeasonXp: 0,
});

describe('daily cap accounting', () => {
  it('cap-exempt rewards (approvals, quests) do not count towards the daily total', () => {
    const acc = new XpTransactionAccumulator();
    expect(acc.addGrant(fakeDb, 'approve_p1', 'u1', read(50, false), 'PROJECT_APPROVED', '2026-12-10')).toBe(50);
    expect(acc.addGrant(fakeDb, 'first_u1', 'u1', read(100, false), 'FIRST_PROJECT', '2026-12-10')).toBe(100);
    const tx = fakeTx();
    acc.apply(tx as any, fakeDb);
    // No daily record write: the student's cap for everyday XP is untouched.
    expect(tx.writes.some((w) => w.path.startsWith('xpDaily/'))).toBe(false);
    expect(acc.getUserTotalXp('u1').awarded).toBe(150);
  });

  it('everyday rewards still count, and mixing only counts the capped part', () => {
    const acc = new XpTransactionAccumulator();
    acc.addGrant(fakeDb, 'vote_a_p1', 'u1', read(3, true), 'RECEIVE_VOTE', '2026-12-10');
    acc.addGrant(fakeDb, 'approve_p1', 'u1', read(50, false), 'PROJECT_APPROVED', '2026-12-10');
    const tx = fakeTx();
    acc.apply(tx as any, fakeDb);
    const daily = tx.writes.find((w) => w.path === 'xpDaily/u1_2026-12-10');
    expect(daily?.data.total).toBe(43); // 40 already earned today + 3, not + 53
  });

  it('treats read states without the flag as capped (older callers)', () => {
    const acc = new XpTransactionAccumulator();
    const legacy = { ...read(10, true) };
    delete (legacy as any).countsTowardDailyCap;
    acc.addGrant(fakeDb, 'streak_u1', 'u1', legacy, 'LOGIN_STREAK', '2026-12-10');
    const tx = fakeTx();
    acc.apply(tx as any, fakeDb);
    expect(tx.writes.find((w) => w.path === 'xpDaily/u1_2026-12-10')?.data.total).toBe(50);
  });
});
