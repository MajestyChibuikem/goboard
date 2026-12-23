// Teams in campaigns: who can be on one, how they form, and which changes are judged.
// Pure, so the browser, the server and the tests share one set of rules.
//
// How a team forms:
//  1. A student signs up with a role (campaignPlayers/{campaignId}__{uid}). If the campaign
//     has a qualifier, passing it signs them up (campaignQualifiers.ts).
//  2. They invite people. Nobody is on a team until they accept (campaignTeams/{id}).
//  3. At campaign.teamsLockAt invitations expire, and admins pair up everyone who
//     isn't on a complete team.
//  4. A complete team can then enter.
// Only the server writes these documents (api/_lib/campaignTeams.ts).

import type { Campaign } from './campaigns.js';

export type CampaignRole = 'designer' | 'frontend' | 'other';

export const CAMPAIGN_ROLES: CampaignRole[] = ['designer', 'frontend', 'other'];
export const ROLE_LABEL: Record<CampaignRole, string> = {
  designer: 'Designer',
  frontend: 'Front-end developer',
  other: 'Other',
};
/** Every team needs at least one of each. firestore.rules checks the same two. */
export const REQUIRED_ROLES: CampaignRole[] = ['designer', 'frontend'];

export function isCampaignRole(v: unknown): v is CampaignRole {
  return CAMPAIGN_ROLES.includes(v as CampaignRole);
}

type TeamRules = Pick<Campaign, 'teamMode' | 'minTeamSize' | 'maxTeamSize'>;

/** "2 people", "2 to 3 people" */
export function teamSizeText(c: Pick<Campaign, 'minTeamSize' | 'maxTeamSize'>): string {
  return c.minTeamSize === c.maxTeamSize ? `${c.minTeamSize} people` : `${c.minTeamSize} to ${c.maxTeamSize} people`;
}

/** One line for students about who can enter. */
export function teamRuleText(c: TeamRules): string {
  if (c.teamMode === 'solo') return 'Solo entries only';
  if (c.teamMode === 'solo_or_duo') return 'Enter solo or as a duo';
  return `Teams of ${teamSizeText(c)}, with at least one designer and one front-end developer`;
}

/** The same, short enough for a card header. */
export function teamRuleShort(c: TeamRules): string {
  if (c.teamMode === 'solo') return 'Solo only';
  if (c.teamMode === 'solo_or_duo') return 'Solo or Duo';
  return `Teams of ${c.minTeamSize === c.maxTeamSize ? c.minTeamSize : `${c.minTeamSize}-${c.maxTeamSize}`}`;
}

/** What's wrong with a team, or null when it can enter. `members` includes the person entering. */
export function checkTeam(
  members: Array<{ uid: string; role: CampaignRole }>,
  c: Pick<Campaign, 'minTeamSize' | 'maxTeamSize'>
): string | null {
  if (new Set(members.map((m) => m.uid)).size !== members.length) return 'The same person is on the team twice.';
  if (members.length < c.minTeamSize || members.length > c.maxTeamSize) {
    return `Teams need ${teamSizeText(c)}, including you. Yours has ${members.length}.`;
  }
  const missing = REQUIRED_ROLES.find((role) => !members.some((m) => m.role === role));
  if (missing) return `Your team needs at least one ${ROLE_LABEL[missing].toLowerCase()}.`;
  return null;
}

export interface TeamMember {
  uid: string;
  /** "@chidi_ux", or a display name if they have no handle. */
  name: string;
  role: CampaignRole;
}

export interface CampaignTeam {
  id: string;
  campaignId: string;
  members: TeamMember[];
  /** Invited, but not on the team unless they accept. */
  invites: TeamMember[];
}

/** A student who signed up for a team campaign. */
export interface CampaignPlayer extends TeamMember {
  campaignId: string;
  teamId: string | null;
}

const asRole = (v: unknown): CampaignRole => (isCampaignRole(v) ? v : 'other');
const people = (uids: unknown, names: any, roles: any): TeamMember[] =>
  (Array.isArray(uids) ? uids : []).map((uid) => ({
    uid: String(uid),
    name: String(names?.[uid] || 'Student'),
    role: asRole(roles?.[uid]),
  }));

export function teamFromData(id: string, d: Record<string, any>): CampaignTeam {
  return {
    id,
    campaignId: String(d.campaignId || ''),
    members: people(d.memberUids, d.memberNames, d.memberRoles),
    invites: people(d.invitedUids, d.inviteNames, d.inviteRoles),
  };
}

export function playerFromData(d: Record<string, any>): CampaignPlayer {
  return {
    campaignId: String(d.campaignId || ''),
    uid: String(d.uid || ''),
    name: String(d.name || 'Student'),
    role: asRole(d.role),
    teamId: typeof d.teamId === 'string' ? d.teamId : null,
  };
}

/**
 * What can happen to teams right now: students form them ('forming'), then they're
 * fixed and admins pair up the rest ('locked'), until entries close.
 */
export function teamStage(
  c: Pick<Campaign, 'status' | 'teamMode' | 'teamsLockAt' | 'closesAt'>,
  now = Date.now()
): 'forming' | 'locked' | 'over' {
  const lock = Date.parse(c.teamsLockAt);
  if (c.teamMode !== 'team' || c.status !== 'open' || Number.isNaN(lock) || now >= Date.parse(c.closesAt)) return 'over';
  return now < lock ? 'forming' : 'locked';
}

/** Required roles nobody in the list has. */
export const missingRoles = (list: Array<{ role: CampaignRole }>): CampaignRole[] =>
  REQUIRED_ROLES.filter((role) => !list.some((m) => m.role === role));

/** Why someone with `role` can't be invited, or null. Counts people already invited. */
export function checkInvite(
  team: Array<{ role: CampaignRole }>,
  role: CampaignRole,
  c: Pick<Campaign, 'maxTeamSize'>
): string | null {
  if (team.length >= c.maxTeamSize) {
    return `Teams have at most ${c.maxTeamSize} people, counting invitations. Cancel one to invite someone else.`;
  }
  const missing = missingRoles([...team, { role }]);
  if (missing.length > c.maxTeamSize - team.length - 1) {
    return `Your last place is for a ${ROLE_LABEL[missing[0]].toLowerCase()}. Every team needs one.`;
  }
  return null;
}

/** Someone without a team, an unfinished team, or a complete team: what an admin pairs up. */
export interface TeamUnit {
  id: string;
  members: TeamMember[];
}

/** Everyone who signed up, grouped into the teams they have. Pending invitations don't count. */
export function teamUnits(players: CampaignPlayer[], teams: CampaignTeam[]): TeamUnit[] {
  const onTeam = new Set(teams.flatMap((t) => t.members.map((m) => m.uid)));
  return [
    ...teams.filter((t) => t.members.length > 0).map((t) => ({ id: t.id, members: t.members })),
    ...players
      .filter((p) => !onTeam.has(p.uid))
      .map((p) => ({ id: `player:${p.uid}`, members: [{ uid: p.uid, name: p.name, role: p.role }] })),
  ];
}

/**
 * Suggests how to pair up everyone who isn't on a complete team. Teams students formed
 * themselves are kept whole. Returns only the groups that need joining; anyone left out
 * can't be placed with the roles and places there are.
 */
export function suggestTeams(units: TeamUnit[], c: Pick<Campaign, 'minTeamSize' | 'maxTeamSize'>): TeamUnit[][] {
  const flat = (g: TeamUnit[]) => g.flatMap((u) => u.members);
  const complete = (g: TeamUnit[]) => checkTeam(flat(g), c) === null;
  const full = units.filter((u) => complete([u]));
  let waiting = units.filter((u) => !full.includes(u));
  const groups: TeamUnit[][] = [];

  // Finishes a group with single people: missing roles first, then up to the smallest size.
  const finish = (start: TeamUnit[]): TeamUnit[] | null => {
    const group = [...start];
    const singles = waiting.filter((u) => u.members.length === 1 && !group.includes(u));
    const take = (want: CampaignRole[]) => {
      for (const role of want) {
        const i = singles.findIndex((u) => u.members[0].role === role);
        if (i >= 0) return group.push(...singles.splice(i, 1));
      }
      return 0;
    };
    for (const role of missingRoles(flat(group))) if (!take([role])) return null;
    // "Other" first, so designers and developers are left for teams that need them.
    while (flat(group).length < c.minTeamSize) if (!take(['other', 'designer', 'frontend'])) return null;
    return complete(group) ? group : null;
  };
  const accept = (group: TeamUnit[]) => {
    groups.push(group);
    waiting = waiting.filter((u) => !group.includes(u));
  };

  for (const unit of waiting.filter((u) => u.members.length > 1)) {
    const group = finish([unit]);
    if (group) accept(group);
  }
  for (;;) {
    const group = finish([]);
    if (!group) break;
    accept(group);
  }
  // Whoever is left joins the smallest team with room.
  const hosts = [...groups, ...full.map((u) => [u])];
  for (const unit of [...waiting]) {
    const host = hosts
      .filter((g) => flat(g).length + unit.members.length <= c.maxTeamSize)
      .sort((a, b) => flat(a).length - flat(b).length)[0];
    if (host) host.push(unit);
  }
  return hosts.filter((g) => g.length > 1);
}

const REPO_RE = /^https?:\/\/(?:www\.)?github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:[/?#].*)?$/i;
const PULL_RE = /^https?:\/\/(?:www\.)?github\.com\/([\w.-]+)\/([\w.-]+)\/pull\/(\d+)(?:[/?#].*)?$/i;

/**
 * Reads the pull request links a team wants judged (one per line) and tidies them.
 * They have to come from the entry's own repo, so nobody lists someone else's work.
 */
export function parseChangeUrls(
  text: string,
  repoUrl: string,
  maxChanges: number
): { urls: string[]; error: string | null } {
  const fail = (error: string) => ({ urls: [], error });
  const lines = text.split(/\s+/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return fail('Add at least one pull request to judge.');

  const repo = repoUrl.trim().match(REPO_RE);
  if (!repo) return fail('Enter your GitHub repository URL first.');
  const full = `${repo[1]}/${repo[2]}`;

  const urls: string[] = [];
  for (const line of lines) {
    const pull = line.match(PULL_RE);
    if (!pull) return fail(`This isn't a pull request link: ${line}`);
    if (`${pull[1]}/${pull[2]}`.toLowerCase() !== full.toLowerCase()) {
      return fail(`Pull request #${pull[3]} is from ${pull[1]}/${pull[2]}, not your entry's repo (${full}).`);
    }
    const url = `https://github.com/${full}/pull/${Number(pull[3])}`;
    if (!urls.includes(url)) urls.push(url);
  }
  if (urls.length > maxChanges) {
    return fail(`Only ${maxChanges} change${maxChanges === 1 ? ' is' : 's are'} judged. You listed ${urls.length}, so choose your best ${maxChanges}.`);
  }
  return { urls, error: null };
}

export function isPullRequestUrl(v: unknown): v is string {
  return typeof v === 'string' && PULL_RE.test(v);
}

/** True for a link students can open: https, with a real host name. */
export function isHttpsUrl(url: string): boolean {
  try {
    const u = new URL(url.trim());
    return u.protocol === 'https:' && u.hostname.includes('.');
  } catch {
    return false;
  }
}

interface EntryPeople {
  displayName: string;
  teamSize: 'solo' | 'duo' | 'team';
  partnerUsername?: string | null;
  members: Array<{ name: string; role: CampaignRole }>;
}

/** Everyone behind an entry on one line: "Ada", "Ada & @chidi", "@ada, @chidi & @ngozi". */
export function entryNames(e: EntryPeople): string {
  if (e.teamSize === 'duo' && e.partnerUsername) return `${e.displayName} & @${e.partnerUsername}`;
  if (e.teamSize !== 'team' || e.members.length === 0) return e.displayName;
  const names = e.members.map((m) => m.name);
  return names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`;
}

export function entryTypeLabel(e: Pick<EntryPeople, 'teamSize' | 'members'>): string {
  if (e.teamSize === 'team') return `Team of ${e.members.length}`;
  return e.teamSize === 'duo' ? 'Duo Team' : 'Solo Entry';
}
