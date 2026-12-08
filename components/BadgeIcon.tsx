import React from 'react';
import { Flag, Hammer, Rocket, GitPullRequest, Flame, Zap, Swords, Medal, Crown, ShieldCheck } from 'lucide-react';
import { BADGES, sortBadges, type AwardedBadge, type BadgeId, type BadgeTier } from '../shared/badges';

const ICONS = { Flag, Hammer, Rocket, GitPullRequest, Flame, Zap, Swords, Medal, Crown, ShieldCheck };

const TIER_STYLES: Record<BadgeTier, string> = {
  gold: 'bg-gradient-to-br from-amber-300 to-yellow-500 text-amber-950 ring-amber-400/60',
  silver: 'bg-gradient-to-br from-slate-200 to-slate-400 text-slate-800 ring-slate-400/60',
  bronze: 'bg-gradient-to-br from-orange-200 to-orange-400 text-orange-900 ring-orange-400/60',
};

const SIZES = { xs: 'w-4 h-4', sm: 'w-6 h-6', md: 'w-10 h-10', lg: 'w-14 h-14' };
const ICON_SIZES = { xs: 'w-2.5 h-2.5', sm: 'w-3.5 h-3.5', md: 'w-5 h-5', lg: 'w-7 h-7' };

/** Badge medallion. Uses custom artwork when a badge defines imageUrl. */
export const BadgeIcon: React.FC<{ id: BadgeId; size?: keyof typeof SIZES; muted?: boolean; title?: string }> = ({
  id,
  size = 'sm',
  muted = false,
  title,
}) => {
  const def = BADGES[id];
  if (!def) return null;
  const label = title ?? `${def.name}: ${def.description}`;
  if (def.imageUrl) {
    return <img src={def.imageUrl} alt={def.name} title={label} className={`${SIZES[size]} rounded-full ${muted ? 'grayscale opacity-40' : ''}`} />;
  }
  const Icon = ICONS[def.icon];
  return (
    <span
      title={label}
      aria-label={def.name}
      className={`inline-flex items-center justify-center rounded-full ring-1 shrink-0 ${SIZES[size]} ${
        muted ? 'bg-neutral-100 dark:bg-neutral-800 text-neutral-400 ring-neutral-200 dark:ring-neutral-700' : TIER_STYLES[def.tier]
      }`}
    >
      <Icon className={ICON_SIZES[size]} />
    </span>
  );
};

/** The user's best few badges, most impressive first. */
export const TopBadges: React.FC<{ badges?: AwardedBadge[]; max?: number; size?: keyof typeof SIZES }> = ({
  badges,
  max = 3,
  size = 'xs',
}) => {
  const top = sortBadges(badges).slice(0, max);
  if (top.length === 0) return null;
  return (
    <span className="inline-flex items-center gap-0.5">
      {top.map((b) => (
        <BadgeIcon key={b.id} id={b.id} size={size} />
      ))}
    </span>
  );
};
