import { describe, it, expect } from 'vitest';
import { checkTeam, entryNames, entryTypeLabel, isHttpsUrl, parseChangeUrls, teamRuleShort, teamRuleText } from '../../shared/campaignTeams';
import { applyPreset, CAMPAIGN_PRESETS } from '../../shared/campaignPresets';
import { emptyCampaign, rubricTotal, validateCampaign } from '../../shared/campaigns';

const size = { minTeamSize: 2, maxTeamSize: 3 };
const ada = { uid: 'ada', role: 'designer' as const };
const chidi = { uid: 'chidi', role: 'frontend' as const };

describe('checkTeam', () => {
  it('accepts a designer and a front-end developer, with or without a third person', () => {
    expect(checkTeam([ada, chidi], size)).toBeNull();
    expect(checkTeam([ada, chidi, { uid: 'ngozi', role: 'other' }], size)).toBeNull();
  });

  it('says what is wrong', () => {
    expect(checkTeam([ada], size)).toMatch(/2 to 3 people, including you. Yours has 1/);
    expect(checkTeam([ada, { ...chidi, role: 'other' }], size)).toMatch(/at least one front-end developer/);
    expect(checkTeam([{ ...ada, role: 'other' }, chidi], size)).toMatch(/at least one designer/);
    expect(checkTeam([ada, { uid: 'ada', role: 'frontend' }], size)).toMatch(/twice/);
  });
});

describe('parseChangeUrls', () => {
  const repo = 'https://github.com/Ada/prayer-book';

  it('tidies links and ignores repeats', () => {
    const text = `${repo}/pull/1/files\n\n http://www.github.com/ada/PRAYER-BOOK/pull/2?x=1\n${repo}/pull/1`;
    expect(parseChangeUrls(text, `${repo}.git`, 8)).toEqual({ urls: [`${repo}/pull/1`, `${repo}/pull/2`], error: null });
  });

  it('refuses other links, other repos, too many and none', () => {
    expect(parseChangeUrls(`${repo}/commit/abc`, repo, 8).error).toMatch(/isn't a pull request/);
    expect(parseChangeUrls('https://github.com/goboard/app/pull/9', repo, 8).error).toMatch(/not your entry's repo/);
    expect(parseChangeUrls(`${repo}/pull/1 ${repo}/pull/2`, repo, 1).error).toMatch(/Only 1 change is judged. You listed 2/);
    expect(parseChangeUrls('  ', repo, 8).error).toMatch(/at least one/);
    expect(parseChangeUrls(`${repo}/pull/1`, '', 8).error).toMatch(/repository URL first/);
  });
});

describe('entry text', () => {
  const entry = { displayName: 'Ada', teamSize: 'solo' as const, members: [] };
  it('names everyone on the entry', () => {
    expect(entryNames(entry)).toBe('Ada');
    expect(entryNames({ ...entry, teamSize: 'duo', partnerUsername: 'chidi' })).toBe('Ada & @chidi');
    const members = ['@ada', '@chidi', '@ngozi'].map((name) => ({ uid: name, name, role: 'other' as const }));
    expect(entryNames({ ...entry, teamSize: 'team', members })).toBe('@ada, @chidi & @ngozi');
    expect(entryTypeLabel({ teamSize: 'team', members })).toBe('Team of 3');
  });

  it('describes who can enter', () => {
    expect(teamRuleText({ teamMode: 'team', ...size })).toMatch(/2 to 3 people, with at least one designer/);
    expect(teamRuleShort({ teamMode: 'team', minTeamSize: 2, maxTeamSize: 2 })).toBe('Teams of 2');
    expect(teamRuleShort({ teamMode: 'solo', ...size })).toBe('Solo only');
  });

  it('only accepts https links with a real host', () => {
    expect(isHttpsUrl('https://my-app.vercel.app')).toBe(true);
    for (const bad of ['http://a.com', 'javascript:alert(1)', 'https://localhost', 'my-app.vercel.app', '']) expect(isHttpsUrl(bad)).toBe(false);
  });
});

describe('campaign presets', () => {
  const draft = { ...emptyCampaign(2), title: 'My campaign', slug: 'my-campaign', opensAt: '2027-01-10T00:00:00.000Z', closesAt: '2027-01-24T00:00:00.000Z', rewards: ['A prize'] };

  it.each(CAMPAIGN_PRESETS.map((p) => p.id))('%s saves as a draft, adds up to 100 points, and has to be filled in before publishing', (id) => {
    const c = applyPreset(draft, id);
    expect(validateCampaign(c)).toEqual([]);
    expect(rubricTotal(c.rubric)).toBe(100);
    expect(c).toMatchObject({ title: 'My campaign', slug: 'my-campaign', season: 2, opensAt: draft.opensAt, rewards: ['A prize'] });
    expect(validateCampaign({ ...c, status: 'open', judgingEndsAt: '2027-01-31T00:00:00.000Z' }).join(' ')).toMatch(/Fill in \{\{/);
  });

  it('keeps a tagline the admin wrote, but not one from another preset', () => {
    expect(applyPreset({ ...draft, tagline: 'Mine' }, 'design').tagline).toBe('Mine');
    expect(applyPreset(applyPreset(draft, 'redesign'), 'design')).toEqual(applyPreset(draft, 'design'));
  });

  it('does not share rubric rows between campaigns', () => {
    const first = applyPreset(draft, 'design');
    first.rubric[0].points = 1;
    expect(applyPreset(draft, 'design').rubric[0].points).toBe(35);
  });
});
