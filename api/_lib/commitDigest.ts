// Pure helpers for the commit summaries (api/commit-digest.ts). No I/O, so they're
// unit-tested directly.

import { timingSafeEqual } from 'node:crypto';

export interface DigestCommit {
  sha: string;
  shortSha: string;
  /** First line of the commit message. */
  message: string;
  author: string;
  url: string;
}

/** owner/repo from a GitHub URL ("https://github.com/a/b", "github.com/a/b.git", "a/b"). */
export function parseRepo(input: unknown): { owner: string; repo: string } | null {
  if (typeof input !== 'string' || !input.trim()) return null;
  const trimmed = input.trim().replace(/\/+$/, '').replace(/\.git$/i, '');
  const url = trimmed.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/([^/\s]+)\/([^/\s#?]+)/i);
  if (url) return { owner: url[1], repo: url[2] };
  const short = trimmed.match(/^([a-zA-Z0-9_.-]+)\/([a-zA-Z0-9_.-]+)$/);
  return short ? { owner: short[1], repo: short[2] } : null;
}

/** Shapes GitHub's /commits response, oldest first. */
export function toDigestCommits(apiCommits: unknown): DigestCommit[] {
  if (!Array.isArray(apiCommits)) return [];
  return apiCommits
    .filter((c: any) => c && typeof c.sha === 'string')
    .map((c: any) => ({
      sha: c.sha,
      shortSha: c.sha.slice(0, 7),
      message: String(c.commit?.message || '').split('\n')[0].trim().slice(0, 140) || '(no message)',
      author: String(c.author?.login || c.commit?.author?.name || 'someone'),
      url: String(c.html_url || ''),
    }))
    .reverse();
}

/** "in the last 2 hours", for the time between two checks. */
export function windowLabel(sinceIso: string, until: Date): string {
  const hours = Math.round((until.getTime() - new Date(sinceIso).getTime()) / 3_600_000);
  if (!Number.isFinite(hours) || hours <= 1) return 'in the last hour';
  if (hours < 48) return `in the last ${hours} hours`;
  return 'since the last check';
}

/** "Script Runner: 5 new commits in the last 2 hours" */
export function digestMessage(title: string, count: number, window: string): string {
  return `${title}: ${count} new commit${count === 1 ? '' : 's'} ${window}`;
}

/** The token from "Bearer <token>", ignoring spaces or newlines pasted along with it. */
export function bearerToken(authHeader: unknown): string {
  if (typeof authHeader !== 'string') return '';
  const match = authHeader.trim().match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : '';
}

/**
 * Checks "Authorization: Bearer <CRON_SECRET>" in constant time. Whitespace around
 * either value is ignored: a newline copied into Vercel or GitHub shouldn't break it.
 */
export function isAuthorizedCron(authHeader: unknown, secret: string | undefined): boolean {
  const expected = Buffer.from(secret?.trim() || '');
  const given = Buffer.from(bearerToken(authHeader));
  if (expected.length === 0) return false;
  return expected.length === given.length && timingSafeEqual(expected, given);
}
