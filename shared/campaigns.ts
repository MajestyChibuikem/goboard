// Campaigns are written by admins in the editor and stored in campaigns/{id}.
// Everything here is pure so the browser, the server and the tests share one model.
// Only type imports: scripts/seed-campaigns.ts loads this file directly in Node.

export type CampaignStatus = 'draft' | 'open' | 'judging' | 'closed' | 'archived';
/** 'team' entries list every member with a role, and need a designer and a front-end developer. */
export type CampaignTeamMode = 'solo' | 'solo_or_duo' | 'team';
export const CAMPAIGN_TEAM_MODES: CampaignTeamMode[] = ['solo', 'solo_or_duo', 'team'];

export const TEAM_SIZE_MIN = 2;
export const TEAM_SIZE_MAX = 5;
export const MAX_CHANGES_LIMIT = 30;

/** Text an admin still has to fill in, e.g. {{app name}}. Blocks publishing. */
const PLACEHOLDER_RE = /\{\{[^{}]+\}\}/;

export const CAMPAIGN_STATUSES: CampaignStatus[] = ['draft', 'open', 'judging', 'closed', 'archived'];
/** Statuses anyone can see. Drafts and archived campaigns are admin-only. */
export const PUBLIC_CAMPAIGN_STATUSES: CampaignStatus[] = ['open', 'judging', 'closed'];

export interface QualifierTasks {
  /** Markdown. Students with the role 'other' only do this one. */
  everyone: string;
  designer: string;
  frontend: string;
}
export const QUALIFIER_TASKS: Array<{ key: keyof QualifierTasks; label: string }> = [
  { key: 'everyone', label: 'Everyone' },
  { key: 'designer', label: 'Designers' },
  { key: 'frontend', label: 'Front-end developers' },
];
export const emptyQualifierTasks = (): QualifierTasks => ({ everyone: '', designer: '', frontend: '' });
export const QUALIFIER_TASK_MAX = 5000;
/** Whether students have to pass a qualifier. Only team campaigns can have one. */
export const needsQualifier = (c: Pick<Campaign, 'teamMode' | 'hasQualifier'>) => c.teamMode === 'team' && c.hasQualifier;

export interface RubricItem {
  label: string;
  points: number;
}

export interface Campaign {
  id: string;
  slug: string;
  season: number;
  title: string;
  tagline: string;
  briefMarkdown: string;
  rubric: RubricItem[];
  rewards: string[];
  minXp: number;
  teamMode: CampaignTeamMode;
  /** Label for the second link students submit, e.g. "Figma or Google Drive link". */
  linkLabel: string;
  /** Minimum words in the entry repo's README. 0 turns the check off. */
  minReadmeWords: number;
  /** Smallest and largest team, counting the person who enters. Only used when teamMode is 'team'. */
  minTeamSize: number;
  maxTeamSize: number;
  /** Ask for a link to the working web app. */
  needsAppUrl: boolean;
  /** Most changes judged, one pull request each. 0 = no limit, and no list is asked for. */
  maxChanges: number;
  /** Accept forks as entries, for campaigns that build on an existing app. */
  allowForks: boolean;
  /** Team campaigns: when invitations expire and admins pair up whoever has no team. ISO. */
  teamsLockAt: string;
  /** Team campaigns: students pass a qualifier before they can be on a team. */
  hasQualifier: boolean;
  qualifierTasks: QualifierTasks;
  /** When students can no longer send their qualifier. ISO. */
  qualifierClosesAt: string;
  opensAt: string; // ISO
  closesAt: string; // ISO
  judgingEndsAt: string; // ISO
  status: CampaignStatus;
  updatedAt?: string;
  updatedBy?: string;
}

/** What the campaign means for a student right now, from its status and dates. */
export type CampaignPhase = 'upcoming' | 'open' | 'judging' | 'closed' | 'hidden';

const time = (iso: string) => {
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? null : t;
};

export function campaignPhase(c: Pick<Campaign, 'status' | 'opensAt' | 'closesAt' | 'judgingEndsAt'>, now = Date.now()): CampaignPhase {
  if (c.status === 'draft' || c.status === 'archived') return 'hidden';
  if (c.status === 'closed') return 'closed';
  if (c.status === 'judging') return 'judging';
  // status === 'open': the dates decide.
  const opens = time(c.opensAt);
  const closes = time(c.closesAt);
  if (opens !== null && now < opens) return 'upcoming';
  if (closes !== null && now >= closes) return 'judging';
  return 'open';
}

export const canSubmitToCampaign = (c: Campaign, now = Date.now()) => campaignPhase(c, now) === 'open';
/** Voting runs while entries are open; it locks for judging and after. */
export const canVoteInCampaign = (c: Campaign, now = Date.now()) => campaignPhase(c, now) === 'open';

const PHASE_ORDER: Record<CampaignPhase, number> = { open: 0, upcoming: 1, judging: 2, closed: 3, hidden: 4 };

/**
 * The campaign to feature on the home page: an open one first, then upcoming, judging,
 * then the most recently closed. Drafts and archived campaigns are never featured.
 */
export function pickActiveCampaign(list: Campaign[], now = Date.now()): Campaign | null {
  const visible = list.filter((c) => campaignPhase(c, now) !== 'hidden');
  if (visible.length === 0) return null;
  return [...visible].sort((a, b) => {
    const pa = PHASE_ORDER[campaignPhase(a, now)];
    const pb = PHASE_ORDER[campaignPhase(b, now)];
    if (pa !== pb) return pa - pb;
    // Same phase: the one ending soonest (open/upcoming) or most recently (judging/closed).
    const ca = time(a.closesAt) ?? 0;
    const cb = time(b.closesAt) ?? 0;
    return pa <= 1 ? ca - cb : cb - ca;
  })[0];
}

/** The date the countdown should aim at for each phase, or null. */
export function countdownTarget(c: Campaign, now = Date.now()): { label: string; at: string } | null {
  switch (campaignPhase(c, now)) {
    case 'upcoming':
      if (needsQualifier(c) && now < (time(c.qualifierClosesAt) ?? 0)) return { label: 'Qualifier closes in', at: c.qualifierClosesAt };
      return { label: 'Opens in', at: c.opensAt };
    case 'open':
      return { label: 'Closes in', at: c.closesAt };
    case 'judging':
      return time(c.judgingEndsAt) !== null && now < (time(c.judgingEndsAt) as number)
        ? { label: 'Winners in', at: c.judgingEndsAt }
        : null;
    default:
      return null;
  }
}

export function countdownParts(targetIso: string, now = Date.now()) {
  const target = time(targetIso);
  const ms = target === null ? 0 : Math.max(0, target - now);
  const totalSeconds = Math.floor(ms / 1000);
  return {
    done: ms === 0,
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  };
}

export const rubricTotal = (rubric: RubricItem[]) => rubric.reduce((sum, r) => sum + (Number(r.points) || 0), 0);

export const CAMPAIGN_SLUG_RE = /^[a-z0-9][a-z0-9_-]{2,59}$/;

export function slugifyCampaign(title: string): string {
  return title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

/**
 * Problems that stop a campaign being saved (any status) or published (open/judging/closed).
 * Returns an empty list when it is fine.
 */
export function validateCampaign(c: Campaign): string[] {
  const errors: string[] = [];
  if (!CAMPAIGN_SLUG_RE.test(c.slug)) errors.push('The slug must be 3-60 lowercase letters, numbers, - or _.');
  if (!c.title.trim()) errors.push('Add a title.');
  if (c.title.length > 120) errors.push('Keep the title under 120 characters.');
  if (c.tagline.length > 280) errors.push('Keep the tagline under 280 characters.');
  if (c.briefMarkdown.length > 20000) errors.push('The brief is too long (20,000 characters max).');
  if (!Number.isInteger(c.season) || c.season < 1) errors.push('The season must be a whole number of 1 or more.');
  if (!Number.isInteger(c.minXp) || c.minXp < 0 || c.minXp > 100000) errors.push('Entry XP must be a whole number from 0.');
  if (!Number.isInteger(c.minReadmeWords) || c.minReadmeWords < 0 || c.minReadmeWords > 2000) {
    errors.push('README words must be a whole number from 0 to 2,000.');
  }
  if (c.teamMode === 'team') {
    const sizes = [c.minTeamSize, c.maxTeamSize];
    if (sizes.some((n) => !Number.isInteger(n) || n < TEAM_SIZE_MIN || n > TEAM_SIZE_MAX)) {
      errors.push(`Teams must have ${TEAM_SIZE_MIN} to ${TEAM_SIZE_MAX} people.`);
    } else if (c.minTeamSize > c.maxTeamSize) {
      errors.push('The smallest team size is larger than the largest.');
    }
  }
  if (!Number.isInteger(c.maxChanges) || c.maxChanges < 0 || c.maxChanges > MAX_CHANGES_LIMIT) {
    errors.push(`The change limit must be a whole number from 0 to ${MAX_CHANGES_LIMIT}.`);
  }
  if (needsQualifier(c) && QUALIFIER_TASKS.some(({ key }) => c.qualifierTasks[key].length > QUALIFIER_TASK_MAX)) {
    errors.push(`Keep each qualifier task under ${QUALIFIER_TASK_MAX.toLocaleString('en')} characters.`);
  }
  if (c.rubric.length > 12) errors.push('Use 12 rubric lines at most.');
  if (c.rubric.some((r) => !r.label.trim() || !Number.isFinite(r.points) || r.points < 0)) {
    errors.push('Every rubric line needs a label and points of 0 or more.');
  }
  if (c.rewards.length > 10) errors.push('List 10 rewards at most.');

  if (c.status !== 'draft' && c.status !== 'archived') {
    const opens = time(c.opensAt);
    const closes = time(c.closesAt);
    const judging = time(c.judgingEndsAt);
    if (opens === null || closes === null || judging === null) {
      errors.push('Set the open, close and winners dates before publishing.');
    } else {
      if (closes <= opens) errors.push('The close date must be after the open date.');
      if (judging < closes) errors.push('The winners date must be on or after the close date.');
      if (c.teamMode === 'team') {
        const lock = time(c.teamsLockAt);
        if (lock === null) errors.push('Set the date teams lock before publishing.');
        else if (lock >= closes) errors.push('Teams must lock before entries close.');
        if (needsQualifier(c)) {
          const qualifierCloses = time(c.qualifierClosesAt);
          if (qualifierCloses === null) errors.push('Set the date the qualifier closes before publishing.');
          else if (lock !== null && qualifierCloses >= lock) errors.push('The qualifier must close before teams lock.');
        }
      }
    }
    if (!c.briefMarkdown.trim()) errors.push('Write the brief before publishing.');
    if (needsQualifier(c)) {
      const empty = QUALIFIER_TASKS.find(({ key }) => !c.qualifierTasks[key].trim());
      if (empty) errors.push(`Write the qualifier task for ${empty.label.toLowerCase()} before publishing.`);
    }
    const texts = [c.title, c.tagline, c.briefMarkdown, c.linkLabel, ...c.rubric.map((x) => x.label), ...c.rewards];
    if (needsQualifier(c)) texts.push(...QUALIFIER_TASKS.map(({ key }) => c.qualifierTasks[key]));
    const left = texts.map((t) => t.match(PLACEHOLDER_RE)?.[0]).find(Boolean);
    if (left) errors.push(`Fill in ${left} before publishing.`);
  }
  return errors;
}

export function emptyCampaign(season = 1): Campaign {
  return {
    id: '',
    slug: '',
    season,
    title: '',
    tagline: '',
    briefMarkdown: '',
    rubric: [],
    rewards: [],
    minXp: 100,
    teamMode: 'solo_or_duo',
    linkLabel: 'Figma or Google Drive link',
    minReadmeWords: 80,
    minTeamSize: 2,
    maxTeamSize: 3,
    needsAppUrl: false,
    maxChanges: 0,
    allowForks: false,
    teamsLockAt: '',
    hasQualifier: false,
    qualifierTasks: emptyQualifierTasks(),
    qualifierClosesAt: '',
    opensAt: '',
    closesAt: '',
    judgingEndsAt: '',
    status: 'draft',
  };
}

function toIso(v: any): string {
  if (!v) return '';
  if (typeof v?.toDate === 'function') return v.toDate().toISOString();
  if (typeof v?.seconds === 'number') return new Date(v.seconds * 1000).toISOString();
  if (typeof v?._seconds === 'number') return new Date(v._seconds * 1000).toISOString();
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString();
}

/** Builds a Campaign from a stored document, filling gaps with safe defaults. */
export function campaignFromData(id: string, d: Record<string, any>): Campaign {
  const base = emptyCampaign();
  const status = CAMPAIGN_STATUSES.includes(d.status) ? (d.status as CampaignStatus) : 'draft';
  return {
    id,
    slug: typeof d.slug === 'string' ? d.slug : id,
    season: Number.isFinite(Number(d.season)) ? Number(d.season) : base.season,
    title: String(d.title || ''),
    tagline: String(d.tagline || ''),
    briefMarkdown: String(d.briefMarkdown || ''),
    rubric: Array.isArray(d.rubric)
      ? d.rubric
          .filter((r: any) => r && typeof r.label === 'string')
          .map((r: any) => ({ label: r.label, points: Number(r.points) || 0 }))
      : [],
    rewards: Array.isArray(d.rewards) ? d.rewards.filter((r: any) => typeof r === 'string') : [],
    minXp: Number.isFinite(Number(d.minXp)) ? Number(d.minXp) : base.minXp,
    teamMode: CAMPAIGN_TEAM_MODES.includes(d.teamMode) ? (d.teamMode as CampaignTeamMode) : 'solo_or_duo',
    linkLabel: String(d.linkLabel || base.linkLabel),
    minReadmeWords: Number.isFinite(Number(d.minReadmeWords)) ? Number(d.minReadmeWords) : base.minReadmeWords,
    // Campaigns saved before team entries existed don't have these.
    minTeamSize: Number.isInteger(d.minTeamSize) ? d.minTeamSize : base.minTeamSize,
    maxTeamSize: Number.isInteger(d.maxTeamSize) ? d.maxTeamSize : base.maxTeamSize,
    needsAppUrl: d.needsAppUrl === true,
    maxChanges: Number.isInteger(d.maxChanges) ? d.maxChanges : base.maxChanges,
    allowForks: d.allowForks === true,
    teamsLockAt: toIso(d.teamsLockAt),
    hasQualifier: d.hasQualifier === true,
    qualifierTasks: {
      everyone: String(d.qualifierTasks?.everyone || ''),
      designer: String(d.qualifierTasks?.designer || ''),
      frontend: String(d.qualifierTasks?.frontend || ''),
    },
    qualifierClosesAt: toIso(d.qualifierClosesAt),
    opensAt: toIso(d.opensAt),
    closesAt: toIso(d.closesAt),
    judgingEndsAt: toIso(d.judgingEndsAt),
    status,
    updatedAt: d.updatedAt ? toIso(d.updatedAt) : undefined,
    updatedBy: typeof d.updatedBy === 'string' ? d.updatedBy : undefined,
  };
}

/** The legacy campaign every older submission belongs to. */
export const LEGACY_CAMPAIGN_ID = 'prayer_book_s1';
