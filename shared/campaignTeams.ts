// Team entries for campaigns: who is on the team, what they do, and which changes are
// judged. Pure, so the entry form, the server and the tests share one set of rules.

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
