// Tracks which badges a student has already been shown, so the "badge earned" popup
// appears once per badge, including badges earned while they were away (for example
// when an admin approves their project). Stored per device in localStorage.
import type { AwardedBadge, BadgeId } from '../shared/badges';

/**
 * On a device that has never recorded seen badges, badges awarded within this window
 * still pop up; older ones are treated as already seen, so existing students aren't
 * shown every badge they've ever earned.
 */
export const FIRST_RUN_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;

const keyFor = (uid: string) => `gb_seen_badges_${uid}`;

/**
 * Badges to celebrate, oldest award first.
 * `seen` is null when this device has no record yet for the user.
 */
export function findUnseenBadges(
  badges: AwardedBadge[] | undefined,
  seen: ReadonlySet<string> | null,
  now: number = Date.now(),
): AwardedBadge[] {
  const list = (badges || []).filter((b) => b && typeof b.id === 'string');
  const fresh = list.filter((b) => {
    if (seen) return !seen.has(b.id);
    const at = Date.parse(b.awardedAt);
    return Number.isFinite(at) && now - at <= FIRST_RUN_WINDOW_MS;
  });
  return fresh.sort((a, b) => (Date.parse(a.awardedAt) || 0) - (Date.parse(b.awardedAt) || 0));
}

export function loadSeenBadges(uid: string): Set<string> | null {
  try {
    const raw = localStorage.getItem(keyFor(uid));
    if (raw === null) return null;
    const parsed = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : []);
  } catch {
    return null;
  }
}

export function saveSeenBadges(uid: string, ids: Iterable<BadgeId | string>): void {
  try {
    localStorage.setItem(keyFor(uid), JSON.stringify([...new Set(ids)]));
  } catch {
    // Storage full or blocked: the popup may show again, which is harmless.
  }
}
