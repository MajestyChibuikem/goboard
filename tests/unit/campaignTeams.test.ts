import { describe, it, expect } from 'vitest';
import {
  checkTeam,
  entryNames,
  entryTypeLabel,
  isHttpsUrl,
  parseChangeUrls,
  suggestTeams,
  teamRuleShort,
  teamRuleText,
  teamStage,
  teamUnits,
  type CampaignRole,
  type TeamUnit,
} from '../../shared/campaignTeams';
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

describe('teamStage', () => {
  const c = { status: 'open' as const, teamMode: 'team' as const, teamsLockAt: '2027-01-08T00:00:00Z', closesAt: '2027-01-24T00:00:00Z' };
  it('forms, locks, then is over', () => {
    expect(teamStage(c, Date.parse('2027-01-07T23:59:59Z'))).toBe('forming');
    expect(teamStage(c, Date.parse('2027-01-08T00:00:00Z'))).toBe('locked');
    expect(teamStage(c, Date.parse('2027-01-24T00:00:00Z'))).toBe('over');
    expect(teamStage({ ...c, status: 'draft' }, 0)).toBe('over');
    expect(teamStage({ ...c, teamMode: 'solo' }, 0)).toBe('over');
    expect(teamStage({ ...c, teamsLockAt: '' }, 0)).toBe('over');
  });
});

describe('suggestTeams', () => {
  // "ada:d" is a designer, "f" a front-end developer, "o" other. One string is one unit.
  const ROLE: Record<string, CampaignRole> = { d: 'designer', f: 'frontend', o: 'other' };
  const unit = (text: string): TeamUnit => ({
    id: text,
    members: text.split(' ').map((p) => ({ uid: p, name: p, role: ROLE[p.split(':')[1]] })),
  });
  const suggest = (units: string[], c = size) => suggestTeams(units.map(unit), c).map((g) => g.flatMap((u) => u.members.map((m) => m.uid)).sort());

  it('pairs designers with developers, then gives everyone else a place', () => {
    expect(suggest(['a:d', 'b:d', 'c:f', 'e:f'])).toEqual([['a:d', 'c:f'], ['b:d', 'e:f']]);
    expect(suggest(['a:d', 'b:f', 'c:o'])).toEqual([['a:d', 'b:f', 'c:o']]);
  });

  it('keeps teams students formed whole, and finishes those first', () => {
    expect(suggest(['a:d', 'b:d c:o', 'e:f'])).toEqual([['b:d', 'c:o', 'e:f']]);
  });

  it('adds someone left over to a complete team with room, and leaves complete teams alone otherwise', () => {
    expect(suggest(['a:d b:f', 'c:d'])).toEqual([['a:d', 'b:f', 'c:d']]);
    expect(suggest(['a:d b:f'])).toEqual([]);
  });

  it('leaves people out when the roles or places run out', () => {
    expect(suggest(['a:d', 'b:d'])).toEqual([]);
    expect(suggest(['a:d', 'b:f', 'c:d', 'e:d'])).toEqual([['a:d', 'b:f', 'c:d']]);
    expect(suggest(['a:d', 'b:f'], { minTeamSize: 3, maxTeamSize: 3 })).toEqual([]);
  });

  it('only ever makes teams that can enter, with nobody twice', () => {
    for (let seed = 1; seed <= 300; seed++) {
      let x = seed * 7919;
      const rand = (n: number) => (x = (x * 48271) % 2147483647) % n;
      const c = { minTeamSize: 2 + rand(2), maxTeamSize: 3 + rand(3) };
      let n = 0;
      const person = () => `p${n++}:${'dfo'[rand(3)]}`;
      const units = Array.from({ length: rand(14) }, () => (rand(4) === 0 ? `${person()} ${person()}` : person()));
      const groups = suggestTeams(units.map(unit), c);
      const everyone = groups.flatMap((g) => g.flatMap((u) => u.members));
      expect(new Set(everyone.map((m) => m.uid)).size).toBe(everyone.length);
      for (const g of groups) expect(checkTeam(g.flatMap((u) => u.members), c)).toBeNull();
    }
  });

  it('counts people on a team once, and ignores pending invitations', () => {
    const ada = { uid: 'ada', name: '@ada', role: 'designer' as const, campaignId: 'c', teamId: 't' };
    const guest = { uid: 'chidi', name: '@chidi', role: 'frontend' as const };
    const team = { id: 't', campaignId: 'c', members: [ada], invites: [guest] };
    expect(teamUnits([ada, { ...guest, campaignId: 'c', teamId: null }], [team]).map((u) => u.id)).toEqual(['t', 'player:chidi']);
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
  const draft = { ...emptyCampaign(2), title: 'My campaign', slug: 'my-campaign', teamsLockAt: '2027-01-08T00:00:00.000Z', opensAt: '2027-01-10T00:00:00.000Z', closesAt: '2027-01-24T00:00:00.000Z', rewards: ['A prize'] };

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
