import { describe, expect, it } from 'vitest';
import { findUnseenBadges, FIRST_RUN_WINDOW_MS } from '../../services/badgeSeen.ts';
import type { AwardedBadge } from '../../shared/badges.ts';

const now = Date.parse('2026-12-09T12:00:00Z');
const iso = (msAgo: number) => new Date(now - msAgo).toISOString();

describe('findUnseenBadges', () => {
  const badges: AwardedBadge[] = [
    { id: 'shipper', awardedAt: iso(60_000) },
    { id: 'builder', awardedAt: iso(FIRST_RUN_WINDOW_MS + 60_000) },
    { id: 'streak_7', awardedAt: iso(120_000) },
  ];

  it('returns badges not in the seen set, oldest first', () => {
    const out = findUnseenBadges(badges, new Set(['builder']), now);
    expect(out.map((b) => b.id)).toEqual(['streak_7', 'shipper']);
  });

  it('returns nothing when everything has been seen', () => {
    expect(findUnseenBadges(badges, new Set(['builder', 'shipper', 'streak_7']), now)).toEqual([]);
  });

  it('on first run only shows recently awarded badges', () => {
    const out = findUnseenBadges(badges, null, now);
    expect(out.map((b) => b.id)).toEqual(['streak_7', 'shipper']);
  });

  it('ignores bad dates on first run and handles missing lists', () => {
    expect(findUnseenBadges([{ id: 'pioneer', awardedAt: 'nope' }], null, now)).toEqual([]);
    expect(findUnseenBadges(undefined, new Set(), now)).toEqual([]);
  });
});
