import { describe, it, expect, beforeEach } from 'vitest';
import { handleScoreAction, isScoreAction } from '../../api/_lib/campaignScores';
import { averageScores, checkPoints, formatPoints, judgesDiffer, rankEntries, scoreFromData, type EntryScore } from '../../shared/campaignScores';

const RUBRIC = [
  { label: 'Accessibility', points: 30 },
  { label: 'Visual design', points: 40 },
  { label: 'Works on phones', points: 30 },
];
const score = (submissionId: string, judgeUid: string, points: number[], over: Partial<EntryScore> = {}): EntryScore => ({
  campaignId: 'c1', submissionId, judgeUid, judgeName: judgeUid, rubric: RUBRIC, points, comment: '', updatedAt: '', ...over,
});

describe('scores', () => {
  it('needs a number for every line, no higher than the line is worth', () => {
    expect(checkPoints(RUBRIC, [30, 0, 12.5])).toEqual({ points: [30, 0, 12.5], error: null });
    expect(checkPoints(RUBRIC, [31, 0, 0]).error).toMatch(/Accessibility.*0 to 30/);
    expect(checkPoints(RUBRIC, [30, -1, 0]).error).toMatch(/Visual design/);
    for (const bad of [[30, 40], [30, 40, NaN], [30, 40, '30'], [30, 40, null], 'x', undefined]) {
      expect(checkPoints(RUBRIC, bad).error).toBeTruthy();
    }
    expect(checkPoints(RUBRIC, [1, 1, 1, 1]).error).toMatch(/every line/);
    expect(checkPoints([], []).error).toMatch(/Add a rubric/);
  });

  it('averages the judges, line by line and in total', () => {
    expect(averageScores(RUBRIC, [])).toBeNull();
    expect(averageScores(RUBRIC, [score('a', 'j1', [26, 29, 24]), score('a', 'j2', [20, 30, 25])])).toEqual({
      lines: [
        { label: 'Accessibility', max: 30, average: 23 },
        { label: 'Visual design', max: 40, average: 29.5 },
        { label: 'Works on phones', max: 30, average: 24.5 },
      ],
      total: 77,
      max: 100,
      judges: 2,
    });
  });

  it('leaves out scores given on an older rubric', () => {
    const old = score('a', 'j1', [30, 40, 30], { rubric: [{ label: 'Accessibility', points: 40 }, ...RUBRIC.slice(1)] });
    expect(averageScores(RUBRIC, [old])).toBeNull();
    expect(averageScores(RUBRIC, [old, score('a', 'j2', [10, 10, 10])])).toMatchObject({ total: 30, judges: 1 });
  });

  it('ranks by total, shares a rank on a tie, and puts unscored entries last', () => {
    const rows = rankEntries(
      RUBRIC,
      ['new', 'b', 'a', 'c', 'newer'].map((id) => ({ id })),
      [score('a', 'j1', [26, 29, 24]), score('b', 'j1', [18, 36, 22]), score('c', 'j1', [29, 26, 24])]
    );
    expect(rows.map((r) => [r.entry.id, r.rank])).toEqual([['a', 1], ['c', 1], ['b', 3], ['new', null], ['newer', null]]);
  });

  it('treats equal averages as a tie even when thirds do not add up exactly', () => {
    const rows = rankEntries(RUBRIC, [{ id: 'a' }, { id: 'b' }], [
      score('a', 'j1', [0.1, 0.2, 0]), score('b', 'j1', [0.3, 0, 0]),
    ]);
    expect(rows.map((r) => r.rank)).toEqual([1, 1]);
    expect(formatPoints(76.666)).toBe('76.7');
    expect(formatPoints(80)).toBe('80');
  });

  it('notices when entries were scored by different judges', () => {
    const all = (...scores: EntryScore[]) => judgesDiffer(RUBRIC, rankEntries(RUBRIC, [{ id: 'a' }, { id: 'b' }, { id: 'new' }], scores));
    const [a1, a2, b1, b2] = [score('a', 'j1', [1, 1, 1]), score('a', 'j2', [1, 1, 1]), score('b', 'j1', [1, 1, 1]), score('b', 'j2', [1, 1, 1])];
    expect(all()).toBe(false);
    expect(all(a1, b1)).toBe(false);
    expect(all(a2, a1, b1, b2)).toBe(false);
    expect(all(a1, a2, b1)).toBe(true);
    expect(all(a1, b2)).toBe(true);
    expect(all(a1, b1, { ...b2, rubric: [] })).toBe(false);
  });

  it('reads damaged documents safely', () => {
    expect(scoreFromData({})).toMatchObject({ rubric: [], points: [], comment: '', judgeName: 'Judge' });
  });
});

// Runs the real actions against a small in-memory Firestore.
type Doc = Record<string, any>;
let data: Record<string, Record<string, Doc>>;
const snap = (name: string, id: string) => ({ id, exists: id in data[name], data: () => structuredClone(data[name][id]) });
const db = {
  collection: (name: string) => ({
    doc: (id: string) => ({ get: async () => snap(name, id), set: async (v: Doc) => void (data[name][id] = v) }),
    where: (field: string, op: string, v: unknown) => ({
      get: async () => ({
        docs: Object.keys(data[name])
          .filter((id) => (op === '==' ? data[name][id][field] === v : (data[name][id][field] || []).includes(v)))
          .map((id) => snap(name, id)),
      }),
    }),
  }),
};
const OPEN = Date.parse('2027-01-15T12:00:00Z');
const JUDGING = Date.parse('2027-01-25T12:00:00Z');

async function act(who: string, action: string, body: Doc = {}, now = JUDGING) {
  const res: any = { status: (code: number) => ((res.code = code), res), json: (b: any) => ((res.body = b), res) };
  const me = { uid: who, data: { handle: who }, isAdmin: async () => who.startsWith('judge') || who === 'boss' };
  await handleScoreAction(db, action, body, me, res, now);
  return res as { code: number; body: Doc };
}
const give = (who: string, submissionId: string, points: unknown, over: Doc = {}, now = JUDGING) =>
  act(who, 'score_entry', { submissionId, points, rubric: RUBRIC, comment: '', ...over }, now);
const refused = async (pattern: RegExp, call: ReturnType<typeof give>) => {
  const res = await call;
  expect(res.body.error).toMatch(pattern);
  expect(res.code).toBeGreaterThanOrEqual(400);
  expect(data.campaignScores).toEqual({});
};

beforeEach(() => {
  data = {
    campaigns: {
      c1: { title: 'Prayer Book', status: 'open', rubric: RUBRIC, opensAt: '2027-01-10T00:00:00Z', closesAt: '2027-01-24T00:00:00Z', judgingEndsAt: '2027-01-30T00:00:00Z' },
    },
    campaignSubmissions: {
      a: { campaignId: 'c1', authorUid: 'ada', memberUids: ['ada', 'chidi'], status: 'approved' },
      b: { campaignId: 'c1', authorUid: 'ngozi', memberUids: ['ngozi', 'boss'], status: 'winner' },
      p: { campaignId: 'c1', authorUid: 'emeka', status: 'pending' },
      other: { campaignId: 'c2', authorUid: 'tobi', status: 'approved' },
    },
    campaignScores: {},
  };
});

describe('judging', () => {
  it('keeps one score per judge, and saving again replaces it', async () => {
    expect((await give('judge1', 'a', [20, 20, 20])).code).toBe(200);
    expect((await give('judge1', 'a', [26, 29, 24], { comment: ' Clear headings. ' })).code).toBe(200);
    expect((await give('judge2', 'a', [20, 30, 25])).code).toBe(200);
    expect(Object.keys(data.campaignScores)).toEqual(['a__judge1', 'a__judge2']);
    expect(data.campaignScores.a__judge1).toMatchObject({
      campaignId: 'c1', submissionId: 'a', judgeName: '@judge1', points: [26, 29, 24], comment: 'Clear headings.', rubric: RUBRIC,
    });
  });

  it('refuses students, judges on the entry, and entries that are not in', async () => {
    await refused(/Only administrators/, give('ada', 'a', [30, 40, 30]));
    await refused(/You're on this entry/, give('boss', 'b', [30, 40, 30]));
    await refused(/Approve this entry/, give('judge1', 'p', [1, 1, 1]));
    await refused(/no longer exists/, give('judge1', 'gone', [1, 1, 1]));
    await refused(/no longer exists/, give('judge1', 'other', [1, 1, 1]));
  });

  it('only scores between the close of entries and the end of the campaign', async () => {
    await refused(/when entries close/, give('judge1', 'a', [1, 1, 1], {}, OPEN));
    data.campaigns.c1.status = 'closed';
    await refused(/has ended/, give('judge1', 'a', [1, 1, 1]));
    data.campaigns.c1.status = 'archived';
    await refused(/has ended/, give('judge1', 'a', [1, 1, 1]));
    data.campaigns.c1.status = 'judging';
    expect((await give('judge1', 'a', [1, 1, 1], {}, OPEN)).code).toBe(200);
  });

  it('checks the points against the rubric the judge was looking at', async () => {
    await refused(/Accessibility.*0 to 30/, give('judge1', 'a', [31, 0, 0]));
    await refused(/rubric just changed/, give('judge1', 'a', [1, 1, 1], { rubric: [...RUBRIC].reverse() }));
    await refused(/rubric just changed/, give('judge1', 'a', [1, 1, 1], { rubric: undefined }));
  });
});

describe('a student’s own result', () => {
  const mine = (who: string) => act(who, 'my_entry_result', { campaignId: 'c1' });
  beforeEach(async () => {
    await give('judge1', 'a', [26, 29, 24], { comment: 'Clear headings.' });
    await give('judge2', 'a', [20, 30, 25]);
    await give('judge1', 'b', [1, 2, 3], { comment: 'Secret to team b.' });
  });

  it('stays private until the campaign ends', async () => {
    const res = await mine('ada');
    expect(res.code).toBe(403);
    expect(res.body.result).toBeUndefined();
  });

  it('then shows everyone on the entry their own average and comments, and no judge', async () => {
    data.campaigns.c1.status = 'closed';
    for (const who of ['ada', 'chidi']) {
      const { body } = await mine(who);
      expect(body.result).toMatchObject({ total: 77, max: 100, judges: 2, comments: ['Clear headings.'] });
      expect(JSON.stringify(body)).not.toMatch(/judge1|judge2|Secret/);
    }
    expect((await mine('ngozi')).body.result).toMatchObject({ total: 6, comments: ['Secret to team b.'] });
  });

  it('is empty for someone who did not enter, was not let in, or was not scored', async () => {
    data.campaigns.c1.status = 'closed';
    expect((await mine('stranger')).body).toEqual({ success: true, result: null });
    expect((await mine('emeka')).body.result).toBeNull();
    data.campaignScores = {};
    expect((await mine('ada')).body.result).toBeNull();
  });
});

it('only handles its own actions', () => {
  expect(isScoreAction('score_entry')).toBe(true);
  expect(isScoreAction('my_entry_result')).toBe(true);
  expect(isScoreAction('team_join')).toBe(false);
  expect(isScoreAction('toString')).toBe(false);
});
