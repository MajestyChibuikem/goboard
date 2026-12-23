import { describe, it, expect } from 'vitest';
import { qualifyingBadges, newlyEarned, sortBadges, levelKey, pickPioneer, xpCrossingTime, type BadgeFacts } from '../../shared/badges';
import { normalizeAcademicLevel } from '../../shared/profileOptions';
import { syncBadges } from '../../api/_lib/badges';

const facts = (f: Partial<BadgeFacts> = {}): BadgeFacts => ({
  approvedProjects: 0,
  launchedProjects: 0,
  contributedProjects: 0,
  streakDays: 0,
  completedQuests: [],
  allQuestIds: ['q1', 'q2'],
  campaignStatuses: [],
  verificationStatus: 'none',
  isLevelPioneer: false,
  ...f,
});

describe('qualifyingBadges', () => {
  it('awards nothing to a brand-new student', () => {
    expect(qualifyingBadges(facts())).toEqual([]);
  });

  it('maps facts to badges', () => {
    const ids = qualifyingBadges(
      facts({
        approvedProjects: 2,
        launchedProjects: 1,
        contributedProjects: 1,
        streakDays: 30,
        completedQuests: ['q1', 'q2'],
        campaignStatuses: ['winner'],
        verificationStatus: 'verified',
        isLevelPioneer: true,
      })
    );
    expect(ids.sort()).toEqual(
      [
        'builder',
        'campaign_finalist',
        'campaign_winner',
        'contributor',
        'pioneer',
        'quest_master',
        'shipper',
        'streak_30',
        'streak_7',
        'verified_student',
      ].sort()
    );
  });

  it('needs every quest for Quest Master and an approved entry for Finalist', () => {
    expect(qualifyingBadges(facts({ completedQuests: ['q1'] }))).not.toContain('quest_master');
    expect(qualifyingBadges(facts({ campaignStatuses: ['pending', 'rejected'] }))).toEqual([]);
  });
});

describe('newlyEarned / sortBadges', () => {
  it('never re-adds a badge and ignores unknown ids', () => {
    expect(newlyEarned([{ id: 'builder', awardedAt: 'x' }], ['builder', 'streak_7'])).toEqual(['streak_7']);
    expect(newlyEarned([], ['nope' as any])).toEqual([]);
  });
  it('sorts most impressive first', () => {
    const sorted = sortBadges([
      { id: 'streak_7', awardedAt: 'a' },
      { id: 'pioneer', awardedAt: 'b' },
      { id: 'bogus' as any, awardedAt: 'c' },
      { id: 'builder', awardedAt: 'd' },
    ]);
    expect(sorted.map((b) => b.id)).toEqual(['pioneer', 'builder', 'streak_7']);
  });
  it('makes level keys', () => {
    expect(levelKey('100 Level')).toBe('100_level');
  });
});

describe('normalizeAcademicLevel', () => {
  it.each([
    ['100 Level', '100 Level'],
    ['100L', '100 Level'],
    ['200l', '200 Level'],
    ['300 level', '300 Level'],
    [' 400 ', '400 Level'],
    ['500lvl', '500 Level'],
    ['Year 2', '200 Level'],
    ['3rd year', '300 Level'],
  ])('%s -> %s', (raw, expected) => {
    expect(normalizeAcademicLevel(raw)).toBe(expected);
  });
  it.each(['', 'Postgraduate', '600L', 'abc', 42])('rejects %s', (raw) => {
    expect(normalizeAcademicLevel(raw)).toBeNull();
  });
});

// ── Minimal in-memory Firestore for syncBadges ──
type Doc = Record<string, any>;
function fakeDb(seed: Record<string, Record<string, Doc>>) {
  const data: Record<string, Record<string, Doc>> = JSON.parse(JSON.stringify(seed));
  const col = (name: string) => (data[name] ||= {});
  const snap = (name: string, id: string) => ({
    id,
    exists: id in col(name),
    data: () => (id in col(name) ? JSON.parse(JSON.stringify(col(name)[id])) : undefined),
  });
  const queryOf = (name: string, filters: [string, string, any][] = []): any => ({
    where: (f: string, op: string, v: any) => queryOf(name, [...filters, [f, op, v]]),
    select: () => queryOf(name, filters),
    get: async () => ({
      docs: Object.keys(col(name))
        .filter((id) =>
          filters.every(([f, op, v]) => {
            const val = col(name)[id][f];
            return op === '==' ? val === v : Array.isArray(val) && val.includes(v);
          })
        )
        .map((id) => snap(name, id)),
    }),
  });
  const db = {
    data,
    collection: (name: string) => ({
      ...queryOf(name),
      doc: (id: string) => ({ __col: name, id, get: async () => snap(name, id) }),
    }),
    runTransaction: async (fn: any) =>
      fn({
        get: async (ref: any) => snap(ref.__col, ref.id),
        create: (ref: any, v: Doc) => {
          if (ref.id in col(ref.__col)) throw new Error('already exists');
          col(ref.__col)[ref.id] = v;
        },
        update: (ref: any, v: Doc) => Object.assign(col(ref.__col)[ref.id], v),
      }),
  };
  return db;
}

describe('syncBadges', () => {
  const base = {
    users: {
      alice: { xp: 150, academicLevel: '100L', streakDays: 8, completedQuests: [], verificationStatus: 'verified' },
      bob: { xp: 300, academicLevel: '100 Level', streakDays: 0 },
    },
    projects: {
      p1: { authorUid: 'alice', approvalStatus: 'approved', status: 'launched' },
      p2: { authorUid: 'bob', approvalStatus: 'approved', contributorUids: ['alice'] },
    },
    campaignSubmissions: {},
    pioneers: {},
  };

  it('awards earned badges once, and the first student to the threshold becomes Pioneer', async () => {
    const db = fakeDb(base);
    const first = await syncBadges(db, 'alice');
    expect(first.sort()).toEqual(['builder', 'contributor', 'pioneer', 'shipper', 'streak_7', 'verified_student'].sort());
    expect(db.data.pioneers['100_level'].uid).toBe('alice');
    expect(db.data.users.alice.badges.find((b: any) => b.id === 'pioneer').note).toBe('100 Level');

    // Bob is in the same level with more XP, but Alice got there first.
    const bob = await syncBadges(db, 'bob');
    expect(bob).toEqual(['builder']);

    // Running again changes nothing.
    expect(await syncBadges(db, 'alice')).toEqual([]);
    expect(db.data.users.alice.badges).toHaveLength(6);
  });

  it('gives everyone on a winning team the campaign badges, not only the person who entered', async () => {
    const db = fakeDb({
      ...base,
      campaignSubmissions: { s1: { authorUid: 'alice', memberUids: ['alice', 'bob'], status: 'winner' } },
    });
    const before = await syncBadges(fakeDb(base), 'bob');
    const extra = (await syncBadges(db, 'bob')).filter((id) => !before.includes(id));
    expect(extra.length).toBeGreaterThan(0);
    expect(await syncBadges(db, 'alice')).toEqual(expect.arrayContaining(extra));
  });

  it('does not award Pioneer below the threshold or without a known level', async () => {
    const db = fakeDb({
      ...base,
      users: { carol: { xp: 99, academicLevel: '200 Level' }, dan: { xp: 500, academicLevel: 'Postgraduate' } },
    });
    expect(await syncBadges(db, 'carol')).toEqual([]);
    expect(await syncBadges(db, 'dan')).toEqual([]);
    expect(db.data.pioneers).toEqual({});
  });
});

describe('pickPioneer', () => {

  it('finds when the running total first reaches the threshold', () => {
    expect(xpCrossingTime([{ amount: 60, atMs: 20 }, { amount: 30, atMs: 10 }, { amount: 15, atMs: 30 }], 100)).toBe(30);
    expect(xpCrossingTime([{ amount: 50, atMs: 1 }], 100)).toBeNull();
  });
  it('picks the earliest to cross, falling back to join date', () => {
    expect(
      pickPioneer([
        { uid: 'late', xp: 500, joinedAtMs: 1, entries: [{ amount: 100, atMs: 50 }] },
        { uid: 'early', xp: 120, joinedAtMs: 5, entries: [{ amount: 100, atMs: 20 }] },
        { uid: 'legacy', xp: 200, joinedAtMs: 30, entries: [] },
        { uid: 'low', xp: 10, joinedAtMs: 0, entries: [] },
      ])
    ).toBe('early');
    expect(pickPioneer([{ uid: 'low', xp: 10, joinedAtMs: 0, entries: [] }])).toBeNull();
  });
});
