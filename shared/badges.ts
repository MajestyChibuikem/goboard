// Achievement badges. Definitions are shared by the server (which awards them) and
// the app (which displays them). Only the server writes users/{uid}.badges.
//
// `icon` names a lucide-react icon for now. To ship custom artwork later, add an
// `imageUrl` per badge and the UI will prefer it.

export type BadgeId =
  | 'pioneer'
  | 'builder'
  | 'shipper'
  | 'contributor'
  | 'streak_7'
  | 'streak_30'
  | 'quest_master'
  | 'campaign_finalist'
  | 'campaign_winner'
  | 'verified_student';

export type BadgeTier = 'bronze' | 'silver' | 'gold';

export interface BadgeDefinition {
  id: BadgeId;
  name: string;
  description: string;
  icon: 'Flag' | 'Hammer' | 'Rocket' | 'GitPullRequest' | 'Flame' | 'Zap' | 'Swords' | 'Medal' | 'Crown' | 'ShieldCheck';
  tier: BadgeTier;
  imageUrl?: string;
  /** Higher shows first when space is limited (e.g. top 3 on the leaderboard). */
  weight: number;
}

export interface AwardedBadge {
  id: BadgeId;
  awardedAt: string; // ISO
  /** Extra context, e.g. the level a Pioneer badge was earned in. */
  note?: string;
}

/** XP a student needs to become the Pioneer of their academic level. */
export const PIONEER_XP = 100;

export const BADGES: Record<BadgeId, BadgeDefinition> = {
  pioneer: {
    id: 'pioneer',
    name: 'Pioneer',
    description: `First student in their level to reach ${PIONEER_XP} XP.`,
    icon: 'Flag',
    tier: 'gold',
    weight: 100,
  },
  campaign_winner: {
    id: 'campaign_winner',
    name: 'Campaign Winner',
    description: 'Won a GoBoard campaign.',
    icon: 'Crown',
    tier: 'gold',
    weight: 95,
  },
  streak_30: {
    id: 'streak_30',
    name: 'Unstoppable',
    description: 'Kept a 30-day login streak.',
    icon: 'Zap',
    tier: 'gold',
    weight: 80,
  },
  quest_master: {
    id: 'quest_master',
    name: 'Quest Master',
    description: 'Completed every active quest.',
    icon: 'Swords',
    tier: 'gold',
    weight: 75,
  },
  shipper: {
    id: 'shipper',
    name: 'Shipper',
    description: 'Launched an approved project.',
    icon: 'Rocket',
    tier: 'silver',
    weight: 70,
  },
  campaign_finalist: {
    id: 'campaign_finalist',
    name: 'Campaign Finalist',
    description: 'Had a campaign entry approved.',
    icon: 'Medal',
    tier: 'silver',
    weight: 65,
  },
  contributor: {
    id: 'contributor',
    name: 'Contributor',
    description: "Contributed code to another student's project.",
    icon: 'GitPullRequest',
    tier: 'silver',
    weight: 60,
  },
  builder: {
    id: 'builder',
    name: 'Builder',
    description: 'Got a first project approved.',
    icon: 'Hammer',
    tier: 'bronze',
    weight: 50,
  },
  streak_7: {
    id: 'streak_7',
    name: 'On Fire',
    description: 'Kept a 7-day login streak.',
    icon: 'Flame',
    tier: 'bronze',
    weight: 40,
  },
  verified_student: {
    id: 'verified_student',
    name: 'Verified Student',
    description: 'Verified as a Godfrey Okoye University student.',
    icon: 'ShieldCheck',
    tier: 'bronze',
    weight: 30,
  },
};

/** Facts the server gathers about a user to decide which badges they've earned. */
export interface BadgeFacts {
  approvedProjects: number;
  launchedProjects: number;
  contributedProjects: number;
  streakDays: number;
  completedQuests: string[];
  allQuestIds: string[];
  campaignStatuses: string[];
  verificationStatus?: string;
  isLevelPioneer: boolean;
}

/** Badges these facts qualify for (excluding ones that need a race, like Pioneer, unless already won). */
export function qualifyingBadges(f: BadgeFacts): BadgeId[] {
  const out: BadgeId[] = [];
  if (f.isLevelPioneer) out.push('pioneer');
  if (f.approvedProjects >= 1) out.push('builder');
  if (f.launchedProjects >= 1) out.push('shipper');
  if (f.contributedProjects >= 1) out.push('contributor');
  if (f.streakDays >= 7) out.push('streak_7');
  if (f.streakDays >= 30) out.push('streak_30');
  if (f.allQuestIds.length > 0 && f.allQuestIds.every((q) => f.completedQuests.includes(q))) out.push('quest_master');
  if (f.campaignStatuses.some((s) => s === 'approved' || s === 'winner')) out.push('campaign_finalist');
  if (f.campaignStatuses.includes('winner')) out.push('campaign_winner');
  if (f.verificationStatus === 'verified') out.push('verified_student');
  return out;
}

/** New badges to add: never removes one already awarded (badges are permanent). */
export function newlyEarned(existing: AwardedBadge[] | undefined, qualifying: BadgeId[]): BadgeId[] {
  const have = new Set((existing || []).map((b) => b.id));
  return qualifying.filter((id) => !have.has(id) && id in BADGES);
}

/** Badges sorted most impressive first; unknown ids are dropped. */
export function sortBadges(badges: AwardedBadge[] | undefined): AwardedBadge[] {
  return (badges || [])
    .filter((b) => b && b.id in BADGES)
    .sort((a, b) => BADGES[b.id].weight - BADGES[a.id].weight);
}

/** Firestore-safe doc id for an academic level, e.g. "100 Level" -> "100_level". */
export function levelKey(level: string): string {
  return level.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_');
}

/**
 * When a user's running XP total first reached `threshold`, from their ledger entries
 * (any order). Returns null if the ledger never gets there (e.g. XP from before the
 * ledger existed).
 */
export function xpCrossingTime(entries: { amount: number; atMs: number }[], threshold: number): number | null {
  let total = 0;
  for (const e of [...entries].sort((a, b) => a.atMs - b.atMs)) {
    total += Number(e.amount) || 0;
    if (total >= threshold) return e.atMs;
  }
  return null;
}

/**
 * Picks a level's Pioneer for the backfill: earliest to cross the threshold according
 * to the ledger; students whose XP predates the ledger fall back to their join date.
 */
export function pickPioneer(
  candidates: { uid: string; xp: number; joinedAtMs: number; entries: { amount: number; atMs: number }[] }[],
  threshold: number = PIONEER_XP
): string | null {
  let best: { uid: string; at: number } | null = null;
  for (const c of candidates) {
    if ((Number(c.xp) || 0) < threshold) continue;
    const at = xpCrossingTime(c.entries, threshold) ?? c.joinedAtMs;
    if (!best || at < best.at) best = { uid: c.uid, at };
  }
  return best?.uid ?? null;
}
