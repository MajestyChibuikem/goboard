import { describe, it, expect } from 'vitest';
import { parseRepo, toDigestCommits, windowLabel, digestMessage, isAuthorizedCron } from '../../api/_lib/commitDigest';
import { buildDiscordMessage } from '../../api/_lib/discord';

describe('parseRepo', () => {
  it('reads common GitHub URL shapes', () => {
    expect(parseRepo('https://github.com/ada/runner')).toEqual({ owner: 'ada', repo: 'runner' });
    expect(parseRepo('github.com/ada/runner.git/')).toEqual({ owner: 'ada', repo: 'runner' });
    expect(parseRepo('https://github.com/ada/runner/tree/main')).toEqual({ owner: 'ada', repo: 'runner' });
    expect(parseRepo('ada/runner')).toEqual({ owner: 'ada', repo: 'runner' });
  });
  it('ignores non-GitHub or empty values', () => {
    expect(parseRepo('https://gitlab.com/ada/runner')).toBeNull();
    expect(parseRepo('')).toBeNull();
    expect(parseRepo(undefined)).toBeNull();
  });
});

describe('toDigestCommits', () => {
  it('keeps the first line, short sha and login, oldest first', () => {
    const api = [
      { sha: 'bbbbbbbbbb', html_url: 'u2', commit: { message: 'fix: two\n\nbody', author: { name: 'Ada L' } }, author: { login: 'ada' } },
      { sha: 'aaaaaaaaaa', html_url: 'u1', commit: { message: 'feat: one', author: { name: 'Kes' } }, author: null },
    ];
    expect(toDigestCommits(api)).toEqual([
      { sha: 'aaaaaaaaaa', shortSha: 'aaaaaaa', message: 'feat: one', author: 'Kes', url: 'u1' },
      { sha: 'bbbbbbbbbb', shortSha: 'bbbbbbb', message: 'fix: two', author: 'ada', url: 'u2' },
    ]);
  });
  it('copes with odd responses', () => {
    expect(toDigestCommits({ message: 'Not Found' })).toEqual([]);
  });
});

describe('labels', () => {
  const until = new Date('2026-12-11T12:00:00Z');
  it('describes the window since the last check', () => {
    expect(windowLabel('2026-12-11T10:00:00Z', until)).toBe('in the last 2 hours');
    expect(windowLabel('2026-12-11T11:20:00Z', until)).toBe('in the last hour');
    expect(windowLabel('2026-12-01T00:00:00Z', until)).toBe('since the last check');
  });
  it('writes the notification text', () => {
    expect(digestMessage('Script Runner', 5, 'in the last 2 hours')).toBe('Script Runner: 5 new commits in the last 2 hours');
    expect(digestMessage('X', 1, 'in the last hour')).toBe('X: 1 new commit in the last hour');
  });
});

describe('isAuthorizedCron', () => {
  it('accepts only the exact bearer secret', () => {
    expect(isAuthorizedCron('Bearer s3cret', 's3cret')).toBe(true);
    expect(isAuthorizedCron('Bearer wrong', 's3cret')).toBe(false);
    expect(isAuthorizedCron('s3cret', 's3cret')).toBe(false);
    expect(isAuthorizedCron(undefined, 's3cret')).toBe(false);
    expect(isAuthorizedCron('Bearer ', '')).toBe(false);
    expect(isAuthorizedCron('Bearer  ', '  ')).toBe(false);
  });

  it('ignores spaces or a newline pasted around either value', () => {
    expect(isAuthorizedCron('Bearer s3cret\n', 's3cret')).toBe(true);
    expect(isAuthorizedCron('Bearer s3cret', ' s3cret\n')).toBe(true);
    expect(isAuthorizedCron('bearer s3cret', 's3cret')).toBe(true);
  });
});

describe('commit summary card', () => {
  it('lists the latest ten with links and says how many came before', () => {
    const commits = Array.from({ length: 12 }, (_, i) => ({ shortSha: `c${i}`, message: `m${i}`, author: 'ada', url: `https://x/${i}` }));
    const msg = buildDiscordMessage({
      kind: 'commit_digest',
      title: 'Script Runner',
      projectId: 'p1',
      repoUrl: 'https://github.com/ada/runner',
      window: 'in the last 2 hours',
      commits,
    }) as any;
    const embed = msg.embeds[0];
    expect(embed.title).toBe('🔨 12 new commits in the last 2 hours');
    expect(embed.url).toBe('https://github.com/ada/runner/commits');
    expect(embed.description.split('\n')[0]).toBe('…and 2 earlier');
    expect(embed.description).toContain('[`c11`](https://x/11)');
    expect(embed.description).not.toContain('c1`]');
  });
});
