import type { UserProfile } from './AuthContext';
import type { UserPrivateDetails } from '../types';
import { getRank, cleanOldFirebaseUrl } from '../services/utils';

// Turns Firestore user records into the signed-in user's profile. Shared by the
// profile listener, refreshProfile and the sign-in fallback in AuthContext, which
// used to carry three copies of this.

type AuthUserLike = { uid: string; displayName: string | null; email: string | null; photoURL: string | null };

export const getDateString = (date = new Date()) => date.toISOString().split('T')[0];

export const getYesterday = () => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return getDateString(d);
};

/** A login streak only counts if the last login was today or yesterday. */
export const getEffectiveStreak = (streakDays: number, lastLoginDate?: string | null): number => {
  if (!streakDays || streakDays <= 0 || !lastLoginDate) return 0;
  const today = getDateString();
  const yesterday = getYesterday();
  if (lastLoginDate !== today && lastLoginDate !== yesterday) {
    return 0;
  }
  return streakDays;
};

/** The profile to start from before anything has been read from Firestore. */
export function blankProfile(user: AuthUserLike): UserProfile {
  return {
    uid: user.uid,
    displayName: user.displayName || 'Student',
    email: user.email || '',
    photoURL: cleanOldFirebaseUrl(user.photoURL),
    xp: 0,
    seasonXp: 0,
    rank: 'Freshman Coder',
    streakDays: 0,
    lastLoginDate: '',
    isAdmin: false,
    joinedAt: new Date().toISOString(),
    hasEditedDisplayName: false,
    goCoins: 0,
    totalGoCoinsEarned: 0,
    verificationStatus: 'none',
    studentIdCardUrl: null,
    bannerPreset: 'gradient-blue',
    bannerUrl: null,
    bannerCustomGradient: null,
    bio: '',
    department: '',
    academicLevel: '',
    accentColor: '#1e3a8a',
    githubProfile: null,
    githubUsernameLower: null,
  };
}

/**
 * Applies a users/{uid} document on top of the current profile (or a blank one).
 * Fields missing from the document keep their current value.
 */
export function profileFromUserDoc(
  prev: UserProfile | null,
  data: Record<string, any>,
  user: AuthUserLike,
  resolveOnboardingCompletedAt: (uid: string, data: any, fallback?: string | null) => string | null
): UserProfile {
  const base = prev || blankProfile(user);
  const xp = Number(data.xp) || 0;
  const seasonXp = Number(data.seasonXp) || 0;

  return {
    ...base,
    displayName: data.displayName || base.displayName,
    hasEditedDisplayName: data.hasEditedDisplayName ?? base.hasEditedDisplayName,
    displayNameEditedAt: data.displayNameEditedAt || base.displayNameEditedAt,
    photoURL: cleanOldFirebaseUrl(data.photoURL) ?? base.photoURL,
    isAdmin: data.isAdmin ?? base.isAdmin,
    xp,
    seasonXp,
    rank: getRank(xp),
    streakDays: getEffectiveStreak(data.streakDays ?? base.streakDays, data.lastLoginDate || base.lastLoginDate),
    lastLoginDate: data.lastLoginDate || base.lastLoginDate,
    goCoins: data.goCoins ?? base.goCoins ?? 0,
    totalGoCoinsEarned: data.totalGoCoinsEarned ?? base.totalGoCoinsEarned ?? 0,
    verificationStatus: data.verificationStatus ?? base.verificationStatus ?? 'none',
    studentIdCardUrl: cleanOldFirebaseUrl(data.studentIdCardUrl) ?? base.studentIdCardUrl ?? null,
    verificationRejectionReason: data.verificationRejectionReason ?? base.verificationRejectionReason,
    bankDetails: data.bankDetails ?? base.bankDetails,
    bannerPreset: data.bannerPreset ?? base.bannerPreset ?? 'gradient-blue',
    bannerUrl: cleanOldFirebaseUrl(data.bannerUrl) ?? base.bannerUrl ?? null,
    bannerCustomGradient: data.bannerCustomGradient ?? base.bannerCustomGradient ?? null,
    bio: data.bio ?? base.bio ?? '',
    department: data.department ?? base.department ?? '',
    academicLevel: data.academicLevel ?? base.academicLevel ?? '',
    accentColor: data.accentColor ?? base.accentColor ?? '#1e3a8a',
    githubProfile: 'githubProfile' in data ? data.githubProfile : base.githubProfile ?? null,
    githubUsernameLower: 'githubUsernameLower' in data ? data.githubUsernameLower : base.githubUsernameLower ?? null,
    handle: data.handle ?? base.handle ?? null,
    badges: Array.isArray(data.badges) ? data.badges : base.badges ?? [],
    handleLocked: data.handleLocked === true || (!('handleLocked' in data) && !!base.handleLocked),
    onboardingCompletedAt: resolveOnboardingCompletedAt(user.uid, data, base.onboardingCompletedAt),
    interests: Array.isArray(data.interests) ? data.interests : base.interests ?? [],
    completedQuests: Array.isArray(data.completedQuests) ? data.completedQuests : base.completedQuests ?? [],
  };
}

/**
 * Overlays users/{uid}/private/details (email, bank details, student ID) on the
 * profile. Until those details have loaded, the profile is returned as it is.
 */
export function withPrivateDetails(
  profile: UserProfile | null,
  details: UserPrivateDetails | null,
  authEmail: string | null | undefined
): UserProfile | null {
  if (!profile || !details) return profile;
  return {
    ...profile,
    email: details.email || authEmail || profile.email || '',
    bankDetails: details.bankDetails || undefined,
    studentIdCardUrl: cleanOldFirebaseUrl(details.studentIdCardUrl ?? null) || null,
    verificationRejectionReason: details.verificationRejectionReason || undefined,
  };
}
