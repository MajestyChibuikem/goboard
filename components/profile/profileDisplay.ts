import type { CampaignConfig } from '../../types';
import type { UserProfile as Profile } from '../../contexts/AuthContext';
import { RANKS } from '../../services/utils';
import { DISCORD_BANNER_PRESETS } from '../../constants';

export const RANK_PROGRESS = RANKS.map((r) => ({
  rank: r.rank,
  min: r.min,
  max: r.max ?? Infinity,
}));

/** Values the profile page shows that are worked out from the profile (moved out of UserProfile.tsx). */
export function profileDisplay(profile: Profile, campaignConfig: CampaignConfig) {
  const currentTier = RANK_PROGRESS.find(t => profile.xp >= t.min && profile.xp <= t.max) || RANK_PROGRESS[0];
  const progressInTier = currentTier.max === Infinity
    ? 100
    : Math.round(((profile.xp - currentTier.min) / (currentTier.max - currentTier.min + 1)) * 100);

  const bannerPresetKey = profile.bannerPreset || 'gradient-blue';
  const bannerPresetConfig = DISCORD_BANNER_PRESETS[bannerPresetKey] || DISCORD_BANNER_PRESETS['gradient-blue'];
  const accentColor = profile.accentColor || '#1e3a8a';

  // Payday qualification checks
  const hasCoins = (profile.goCoins || 0) > 0;
  const isIdVerified = profile.verificationStatus === 'verified';
  const hasBankInfo = Boolean(
    profile.bankDetails?.bankName &&
    profile.bankDetails?.accountNumber &&
    profile.bankDetails?.accountName
  );
  const completedStepsCount = [hasCoins, isIdVerified, hasBankInfo].filter(Boolean).length;
  const isFullyQualifiedForPayday = hasCoins && isIdVerified && hasBankInfo;

  // Estimated Naira payout based on live exchange rate
  const estimatedNaira = Math.round(((profile.goCoins || 0) / 500) * (campaignConfig.nairaPer500Coins || 500));

  return {
    currentTier,
    progressInTier,
    bannerPresetKey,
    bannerPresetConfig,
    accentColor,
    hasCoins,
    isIdVerified,
    hasBankInfo,
    completedStepsCount,
    isFullyQualifiedForPayday,
    estimatedNaira,
  };
}
export type ProfileDisplay = ReturnType<typeof profileDisplay>;
