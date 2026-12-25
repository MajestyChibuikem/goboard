// Judging: admins score each campaign entry against the campaign's rubric.
// Pure, so the browser, the server and the tests share one set of rules.
//
// How it works:
//  1. Once entries close, each admin can score an entry: points for every rubric line and an
//     optional comment (campaignScores/{submissionId}__{judgeUid}).
//  2. An entry's result is the average of its judges. Entries are ranked by it, but an admin
//     still chooses the winners.
//  3. When the campaign ends the scores are final, and each team can see its own.
// Only the server writes these documents, and only admins can read them. Students get their
// own result through the server (api/_lib/campaignScores.ts).

import { campaignPhase, rubricTotal, type Campaign, type RubricItem } from './campaigns.js';

export const SCORE_COMMENT_MAX = 1000;

export interface EntryScore {
  campaignId: string;
  submissionId: string;
  judgeUid: string;
  judgeName: string;
  /** The rubric as it was when they scored. If it changes later, the score stops counting. */
  rubric: RubricItem[];
  /** One number per rubric line, in the same order. */
  points: number[];
  comment: string;
  updatedAt: string; // ISO
}

export function scoreFromData(d: Record<string, any>): EntryScore {
  return {
    campaignId: String(d.campaignId || ''),
    submissionId: String(d.submissionId || ''),
    judgeUid: String(d.judgeUid || ''),
    judgeName: String(d.judgeName || 'Judge'),
    rubric: Array.isArray(d.rubric)
      ? d.rubric.map((r: any) => ({ label: String(r?.label || ''), points: Number(r?.points) || 0 }))
      : [],
    points: Array.isArray(d.points) ? d.points.map((p: any) => Number(p) || 0) : [],
    comment: String(d.comment || ''),
    updatedAt: String(d.updatedAt || ''),
  };
}

/** 'early' until entries close, 'open' while judging, 'final' once the campaign has ended. */
export function judgingStage(
  c: Pick<Campaign, 'status' | 'opensAt' | 'closesAt' | 'judgingEndsAt'>,
  now = Date.now()
): 'none' | 'early' | 'open' | 'final' {
  switch (campaignPhase(c, now)) {
    case 'upcoming':
    case 'open':
      return 'early';
    case 'judging':
      return 'open';
    case 'closed':
      return 'final';
    default:
      return 'none';
  }
}

export const sameRubric = (a: RubricItem[], b: unknown): boolean =>
  Array.isArray(b) && a.length === b.length && a.every((r, i) => r.label === b[i]?.label && r.points === b[i]?.points);

/** One number for every rubric line, from 0 to what the line is worth. */
export function checkPoints(rubric: RubricItem[], given: unknown): { points: number[]; error: string | null } {
  const list = Array.isArray(given) ? given : [];
  if (rubric.length === 0) return { points: [], error: 'Add a rubric to the campaign before scoring.' };
  for (const [i, line] of rubric.entries()) {
    const n = list[i];
    if (typeof n !== 'number' || !Number.isFinite(n) || n < 0 || n > line.points) {
      return { points: [], error: `Give “${line.label}” a score from 0 to ${line.points}.` };
    }
  }
  if (list.length !== rubric.length) return { points: [], error: 'Score every line of the rubric.' };
  return { points: list, error: null };
}

export interface EntryResult {
  lines: Array<{ label: string; max: number; average: number }>;
  total: number;
  max: number;
  judges: number;
}

/** Averages of thirds don't add up exactly, so two equal results could look different. */
const tidy = (n: number) => Math.round(n * 100) / 100;

/** The average of an entry's judges, or null when nobody has scored it on this rubric. */
export function averageScores(rubric: RubricItem[], scores: EntryScore[]): EntryResult | null {
  const counted = scores.filter((s) => sameRubric(rubric, s.rubric) && s.points.length === rubric.length);
  if (rubric.length === 0 || counted.length === 0) return null;
  const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
  return {
    lines: rubric.map((r, i) => ({
      label: r.label,
      max: r.points,
      average: tidy(sum(counted.map((s) => s.points[i])) / counted.length),
    })),
    total: tidy(sum(counted.flatMap((s) => s.points)) / counted.length),
    max: rubricTotal(rubric),
    judges: counted.length,
  };
}

export interface RankedEntry<T> {
  entry: T;
  scores: EntryScore[];
  result: EntryResult | null;
  /** Equal totals share a rank. Null until someone has scored it. */
  rank: number | null;
}

/** Highest total first, then the entries nobody has scored. */
export function rankEntries<T extends { id: string }>(rubric: RubricItem[], entries: T[], scores: EntryScore[]): RankedEntry<T>[] {
  const rows = entries.map((entry) => {
    const own = scores.filter((s) => s.submissionId === entry.id);
    return { entry, scores: own, result: averageScores(rubric, own) };
  });
  const totals = rows.flatMap((r) => (r.result ? [r.result.total] : []));
  return rows
    .map((r) => ({ ...r, rank: r.result ? totals.filter((t) => t > r.result!.total).length + 1 : null }))
    .sort((a, b) => (a.rank ?? entries.length + 1) - (b.rank ?? entries.length + 1));
}

/** Whether scored entries had different judges, so one strict judge can move the ranking. */
export function judgesDiffer(rubric: RubricItem[], rows: Array<Pick<RankedEntry<unknown>, 'scores'>>): boolean {
  const panels = rows
    .map((r) => r.scores.filter((s) => sameRubric(rubric, s.rubric)).map((s) => s.judgeUid).sort().join())
    .filter(Boolean);
  return new Set(panels).size > 1;
}

/** "26" or "26.5". */
export const formatPoints = (n: number) => String(Math.round(n * 10) / 10);

/** Everyone who made an entry. They can see its result, and can't judge it. */
export const entryPeople = (e: { authorUid?: string; partnerUid?: string | null; memberUids?: string[] }): string[] =>
  [...new Set([e.authorUid, e.partnerUid, ...(Array.isArray(e.memberUids) ? e.memberUids : [])])].filter((x): x is string => !!x);

/** What a team sees after the campaign ends. Judges aren't named. */
export interface MyEntryResult extends EntryResult {
  comments: string[];
}
