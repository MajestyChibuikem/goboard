import { describe, it, expect } from 'vitest';
import { checkQualifierLinks, qualifierFromData, qualifierStage, teamButtonLabel } from '../../shared/campaignQualifiers';
import { campaignFromData, countdownTarget, emptyCampaign, validateCampaign, type Campaign } from '../../shared/campaigns';
import { applyPreset } from '../../shared/campaignPresets';

const campaign = (over: Partial<Campaign> = {}): Campaign => ({
  ...emptyCampaign(),
  slug: 'prayer-book',
  title: 'Prayer Book',
  briefMarkdown: 'Brief',
  status: 'open',
  teamMode: 'team',
  hasQualifier: true,
  qualifierTasks: { everyone: 'Review', designer: 'Screen', frontend: 'Page' },
  qualifierClosesAt: '2027-01-05T00:00:00.000Z',
  teamsLockAt: '2027-01-08T00:00:00.000Z',
  opensAt: '2027-01-10T00:00:00.000Z',
  closesAt: '2027-01-24T00:00:00.000Z',
  judgingEndsAt: '2027-01-30T00:00:00.000Z',
  ...over,
});
const at = (day: string) => Date.parse(`2027-01-${day}T00:00:00Z`);

describe('qualifier dates', () => {
  it('is open, then closed, and only for a running team campaign that has one', () => {
    expect(qualifierStage(campaign(), at('04'))).toBe('open');
    expect(qualifierStage(campaign(), at('05'))).toBe('closed');
    expect(qualifierStage(campaign(), at('24'))).toBe('none');
    for (const over of [{ hasQualifier: false }, { teamMode: 'solo' as const }, { status: 'draft' as const }]) {
      expect(qualifierStage(campaign(over), at('04'))).toBe('none');
    }
  });

  it('tells students what to do next', () => {
    expect(teamButtonLabel(campaign(), at('04'))).toBe('Take the qualifier');
    expect(teamButtonLabel(campaign(), at('06'))).toBe('Go to your team');
    expect(teamButtonLabel(campaign(), at('09'))).toBeNull();
    expect(teamButtonLabel(campaign({ hasQualifier: false }), at('04'))).toBe('Join or form a team');
    expect(countdownTarget(campaign(), at('04'))).toEqual({ label: 'Qualifier closes in', at: campaign().qualifierClosesAt });
    expect(countdownTarget(campaign(), at('06'))?.label).toBe('Opens in');
    expect(countdownTarget(campaign({ hasQualifier: false }), at('04'))?.label).toBe('Opens in');
  });
});

describe('publishing a campaign with a qualifier', () => {
  const problems = (over: Partial<Campaign>) => validateCampaign(campaign(over)).join(' ');
  it('needs its date and every task', () => {
    expect(problems({})).toBe('');
    expect(problems({ qualifierClosesAt: '' })).toMatch(/date the qualifier closes/);
    expect(problems({ qualifierClosesAt: '2027-01-08T00:00:00.000Z' })).toMatch(/close before teams lock/);
    expect(problems({ qualifierTasks: { everyone: 'x', designer: ' ', frontend: 'x' } })).toMatch(/task for designers/);
    expect(problems({ qualifierTasks: { everyone: 'Use {{app}}', designer: 'x', frontend: 'x' } })).toMatch(/Fill in \{\{app\}\}/);
    expect(problems({ qualifierTasks: { everyone: 'x'.repeat(5001), designer: 'x', frontend: 'x' } })).toMatch(/under 5,000/);
  });

  it('asks for none of that when the qualifier is off, unused or still a draft', () => {
    const blank = { qualifierClosesAt: '', qualifierTasks: { everyone: '', designer: '', frontend: '' } };
    expect(problems({ ...blank, hasQualifier: false })).toBe('');
    expect(problems({ ...blank, teamMode: 'solo' })).toBe('');
    expect(problems({ ...blank, status: 'draft' })).toBe('');
  });

  it('is on in the redesign preset only, with its own copy of the tasks', () => {
    const redesign = applyPreset(emptyCampaign(), 'redesign');
    expect(redesign.hasQualifier).toBe(true);
    expect(Object.values(redesign.qualifierTasks).every((t) => t.trim() && !t.includes('{{'))).toBe(true);
    redesign.qualifierTasks.everyone = 'changed';
    expect(applyPreset(emptyCampaign(), 'redesign').qualifierTasks.everyone).not.toBe('changed');
    expect(applyPreset(redesign, 'design').hasQualifier).toBe(false);
  });

  it('reads campaigns saved before qualifiers existed', () => {
    const old = campaignFromData('old', { title: 'Old', teamMode: 'team', status: 'open' });
    expect(old.hasQualifier).toBe(false);
    expect(old.qualifierTasks).toEqual({ everyone: '', designer: '', frontend: '' });
  });
});

describe('qualifier links', () => {
  const all = { everyone: ' https://docs.google.com/d/1 ', design: 'https://figma.com/x', page: 'https://ada.dev', code: 'https://github.com/ada/page', extra: 'https://x.com' };
  it('keeps only what each role sends', () => {
    expect(checkQualifierLinks('designer', all).links).toEqual({ everyone: 'https://docs.google.com/d/1', design: all.design });
    expect(Object.keys(checkQualifierLinks('frontend', all).links)).toEqual(['everyone', 'page', 'code']);
    expect(Object.keys(checkQualifierLinks('other', all).links)).toEqual(['everyone']);
  });

  it('refuses missing and unsafe links', () => {
    expect(checkQualifierLinks('designer', null).error).toMatch(/task for everyone/);
    expect(checkQualifierLinks('designer', { everyone: all.everyone }).error).toMatch(/Figma link/);
    expect(checkQualifierLinks('other', { everyone: 'javascript:alert(1)' }).error).toMatch(/https/);
    expect(checkQualifierLinks('other', { everyone: `https://a.co/${'x'.repeat(500)}` }).error).toMatch(/https/);
    expect(checkQualifierLinks('other', { everyone: ['https://a.co'] }).error).toMatch(/https/);
  });

  it('never reads an unknown status as a pass', () => {
    expect(qualifierFromData({ status: 'approved' }).status).toBe('pending');
  });
});
