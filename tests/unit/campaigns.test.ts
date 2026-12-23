import { describe, it, expect } from 'vitest';
import {
  campaignPhase,
  canSubmitToCampaign,
  canVoteInCampaign,
  pickActiveCampaign,
  countdownTarget,
  countdownParts,
  validateCampaign,
  campaignFromData,
  slugifyCampaign,
  rubricTotal,
  emptyCampaign,
  type Campaign,
} from '../../shared/campaigns';

const T = (iso: string) => new Date(iso).getTime();
const make = (over: Partial<Campaign> = {}): Campaign => ({
  ...emptyCampaign(),
  id: 'break-2026',
  slug: 'break-2026',
  title: 'Break Build',
  briefMarkdown: '## Brief',
  opensAt: '2026-12-10T00:00:00.000Z',
  closesAt: '2026-12-31T00:00:00.000Z',
  judgingEndsAt: '2027-01-07T00:00:00.000Z',
  status: 'open',
  ...over,
});

describe('campaignPhase', () => {
  it('hides drafts and archived campaigns', () => {
    expect(campaignPhase(make({ status: 'draft' }))).toBe('hidden');
    expect(campaignPhase(make({ status: 'archived' }))).toBe('hidden');
  });

  it('follows the dates while the status is open', () => {
    const c = make();
    expect(campaignPhase(c, T('2026-12-09T12:00:00Z'))).toBe('upcoming');
    expect(campaignPhase(c, T('2026-12-15T12:00:00Z'))).toBe('open');
    expect(campaignPhase(c, T('2026-12-31T00:00:00Z'))).toBe('judging');
  });

  it('respects an explicit judging or closed status', () => {
    expect(campaignPhase(make({ status: 'judging' }), T('2026-12-15T00:00:00Z'))).toBe('judging');
    expect(campaignPhase(make({ status: 'closed' }), T('2026-12-15T00:00:00Z'))).toBe('closed');
  });

  it('only takes entries and votes while open', () => {
    const c = make();
    expect(canSubmitToCampaign(c, T('2026-12-15T00:00:00Z'))).toBe(true);
    expect(canSubmitToCampaign(c, T('2027-01-01T00:00:00Z'))).toBe(false);
    expect(canVoteInCampaign(make({ status: 'judging' }), T('2026-12-15T00:00:00Z'))).toBe(false);
  });
});

describe('pickActiveCampaign', () => {
  const now = T('2026-12-15T00:00:00Z');
  it('prefers open, then upcoming, judging, closed; never drafts', () => {
    const open = make({ id: 'open' });
    const upcoming = make({ id: 'up', opensAt: '2027-01-01T00:00:00Z', closesAt: '2027-02-01T00:00:00Z', judgingEndsAt: '2027-02-08T00:00:00Z' });
    const closed = make({ id: 'closed', status: 'closed' });
    const draft = make({ id: 'draft', status: 'draft' });
    expect(pickActiveCampaign([closed, draft, upcoming, open], now)?.id).toBe('open');
    expect(pickActiveCampaign([closed, draft, upcoming], now)?.id).toBe('up');
    expect(pickActiveCampaign([closed, draft], now)?.id).toBe('closed');
    expect(pickActiveCampaign([draft], now)).toBeNull();
  });

  it('shows the most recently closed campaign first', () => {
    const older = make({ id: 'older', status: 'closed', closesAt: '2026-06-01T00:00:00Z', opensAt: '2026-05-01T00:00:00Z', judgingEndsAt: '2026-06-08T00:00:00Z' });
    const newer = make({ id: 'newer', status: 'closed' });
    expect(pickActiveCampaign([older, newer], now)?.id).toBe('newer');
  });
});

describe('countdown', () => {
  it('aims at the next date for the phase', () => {
    const c = make();
    expect(countdownTarget(c, T('2026-12-01T00:00:00Z'))).toEqual({ label: 'Opens in', at: c.opensAt });
    expect(countdownTarget(c, T('2026-12-15T00:00:00Z'))).toEqual({ label: 'Closes in', at: c.closesAt });
    expect(countdownTarget(c, T('2027-01-02T00:00:00Z'))).toEqual({ label: 'Winners in', at: c.judgingEndsAt });
    expect(countdownTarget(make({ status: 'closed' }))).toBeNull();
  });

  it('splits the remaining time', () => {
    const p = countdownParts('2026-12-02T01:02:03Z', T('2026-12-01T00:00:00Z'));
    expect(p).toEqual({ done: false, days: 1, hours: 1, minutes: 2, seconds: 3 });
    expect(countdownParts('2026-12-01T00:00:00Z', T('2026-12-02T00:00:00Z')).done).toBe(true);
  });
});

describe('validateCampaign', () => {
  it('accepts a complete campaign', () => {
    expect(validateCampaign(make())).toEqual([]);
  });

  it('lets drafts be saved without dates', () => {
    expect(validateCampaign(make({ status: 'draft', opensAt: '', closesAt: '', judgingEndsAt: '', briefMarkdown: '' }))).toEqual([]);
  });

  it('blocks publishing without dates or a brief, or with dates out of order', () => {
    expect(validateCampaign(make({ opensAt: '' })).join(' ')).toMatch(/dates/);
    expect(validateCampaign(make({ briefMarkdown: ' ' })).join(' ')).toMatch(/brief/);
    expect(validateCampaign(make({ closesAt: '2026-12-01T00:00:00Z' })).join(' ')).toMatch(/after the open date/);
    expect(validateCampaign(make({ judgingEndsAt: '2026-12-20T00:00:00Z' })).join(' ')).toMatch(/winners date/);
  });

  it('checks the slug and numbers', () => {
    expect(validateCampaign(make({ slug: 'Bad Slug' }))).not.toEqual([]);
    expect(validateCampaign(make({ minXp: -1 }))).not.toEqual([]);
    expect(validateCampaign(make({ rubric: [{ label: '', points: 10 }] }))).not.toEqual([]);
  });
});

describe('team and change settings', () => {
  it('checks team sizes only for team campaigns', () => {
    expect(validateCampaign(make({ teamMode: 'team', minTeamSize: 2, maxTeamSize: 3, teamsLockAt: '2026-12-09T00:00:00.000Z' }))).toEqual([]);
    expect(validateCampaign(make({ teamMode: 'team', minTeamSize: 1 })).join(' ')).toMatch(/2 to 5 people/);
    expect(validateCampaign(make({ teamMode: 'team', maxTeamSize: 6 })).join(' ')).toMatch(/2 to 5 people/);
    expect(validateCampaign(make({ teamMode: 'team', minTeamSize: 4, maxTeamSize: 3 })).join(' ')).toMatch(/larger/);
    expect(validateCampaign(make({ teamMode: 'solo', minTeamSize: 0 }))).toEqual([]);
  });

  it('needs a date for teams to lock, before entries close', () => {
    const team = (teamsLockAt: string, status: Campaign['status'] = 'open') => validateCampaign(make({ teamMode: 'team', teamsLockAt, status })).join(' ');
    expect(team('')).toMatch(/date teams lock/);
    expect(team('2026-12-31T00:00:00.000Z')).toMatch(/before entries close/);
    expect(team('', 'draft')).toBe('');
    expect(validateCampaign(make({ teamMode: 'solo_or_duo' }))).toEqual([]);
  });

  it('keeps the change limit within range', () => {
    expect(validateCampaign(make({ maxChanges: 8 }))).toEqual([]);
    for (const maxChanges of [-1, 1.5, 31]) expect(validateCampaign(make({ maxChanges }))).not.toEqual([]);
  });

  it('blocks publishing while text still has to be filled in', () => {
    const c = make({ briefMarkdown: 'Start from {{link to the code}}' });
    expect(validateCampaign(c).join(' ')).toContain('{{link to the code}}');
    expect(validateCampaign({ ...c, status: 'draft' })).toEqual([]);
    expect(validateCampaign(make({ tagline: 'Fix {{app name}}' }))).not.toEqual([]);
  });

  it('reads campaigns saved before these settings existed', () => {
    const old = campaignFromData('x', { title: 'T', teamMode: 'solo_or_duo' });
    expect(old).toMatchObject({ teamMode: 'solo_or_duo', needsAppUrl: false, maxChanges: 0, allowForks: false });
    const team = campaignFromData('y', { teamMode: 'team', minTeamSize: 2, maxTeamSize: 4, needsAppUrl: true, maxChanges: 8, allowForks: true });
    expect(team).toMatchObject({ teamMode: 'team', maxTeamSize: 4, needsAppUrl: true, maxChanges: 8, allowForks: true });
  });
});

describe('helpers', () => {
  it('slugifies titles', () => {
    expect(slugifyCampaign('  Break Build: Café Edition! ')).toBe('break-build-cafe-edition');
  });

  it('totals the rubric', () => {
    expect(rubricTotal([{ label: 'a', points: 35 }, { label: 'b', points: 65 }])).toBe(100);
  });

  it('reads stored documents, including Firestore timestamps', () => {
    const c = campaignFromData('x', {
      title: 'T',
      status: 'weird',
      teamMode: 'solo',
      opensAt: { toDate: () => new Date('2026-12-10T00:00:00Z') },
      closesAt: { seconds: T('2026-12-31T00:00:00Z') / 1000 },
      rubric: [{ label: 'UX', points: '35' }, null],
    });
    expect(c.status).toBe('draft');
    expect(c.slug).toBe('x');
    expect(c.teamMode).toBe('solo');
    expect(c.opensAt).toBe('2026-12-10T00:00:00.000Z');
    expect(c.closesAt).toBe('2026-12-31T00:00:00.000Z');
    expect(c.rubric).toEqual([{ label: 'UX', points: 35 }]);
    expect(c.minXp).toBe(100);
  });
});
