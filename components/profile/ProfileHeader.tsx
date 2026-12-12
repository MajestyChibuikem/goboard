import React from 'react';
import { m as motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { RANK_EMOJIS, formatDate } from '../../services/utils';
import {
  Mail,
  Calendar,
  Layers,
  Flame,
  Edit2,
  ShieldCheck,
  Coins,
  Palette,
  Camera,
  Sparkles,
  GraduationCap,
  CheckCircle2,
  Github,
} from 'lucide-react';
import type { ProfileDisplay } from './profileDisplay';
import type { ProfileUploadsState } from './useProfileUploads';
import type { DisplayNameEditState } from './useDisplayNameEdit';
import type { ProfileStyleState } from './useProfileStyle';
import type { UserProfile as Profile } from '../../contexts/AuthContext';
import type { User } from 'firebase/auth';

/** Part of the profile page (moved out of UserProfile.tsx unchanged). */
export function ProfileHeader({ view, uploads, nameEdit, style, profile, user, activeTab, handleTabChange }: {
  view: ProfileDisplay;
  uploads: ProfileUploadsState;
  nameEdit: DisplayNameEditState;
  style: ProfileStyleState;
  profile: Profile;
  user: User;
  activeTab: 'overview' | 'wallet';
  handleTabChange: (tab: 'overview' | 'wallet') => void;
}) {
  const { bannerPresetConfig, accentColor, completedStepsCount, isFullyQualifiedForPayday, estimatedNaira } = view;
  const { uploadingAvatar, uploadingBanner, uploadError, avatarInputRef, bannerInputRef } = uploads;
  const { setShowEditName, setNewName } = nameEdit;
  const { setShowCustomizeModal } = style;

  return (
    <div
      className="bg-white dark:bg-neutral-900 rounded-3xl border border-neutral-200/80 dark:border-neutral-800 shadow-card overflow-hidden mb-6"
      style={{ borderTopColor: accentColor }}
    >
      {/* Modular Top Banner Slot (Ready for future SDK animated banners) */}
      <div
        data-sdk-banner-slot="true"
        className={`relative h-36 sm:h-48 w-full overflow-hidden ${!profile.bannerUrl && !profile.bannerCustomGradient ? bannerPresetConfig.className : 'bg-neutral-900'}`}
        style={profile.bannerCustomGradient && !profile.bannerUrl ? { background: profile.bannerCustomGradient } : undefined}
      >
        {profile.bannerUrl ? (
          <img
            src={profile.bannerUrl}
            alt="Profile banner"
            className="w-full h-full object-cover"
          />
        ) : (
          /* Subtle decorative mesh overlay for preset banners */
          <div
            className="absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                'radial-gradient(circle at 20% 50%, rgba(255,255,255,0.35) 0%, transparent 50%), radial-gradient(circle at 80% 20%, rgba(255,255,255,0.25) 0%, transparent 40%)',
            }}
          />
        )}

        {/* Top-right Banner Actions */}
        <div className="absolute top-4 right-4 flex items-center gap-2">
          <button
            type="button"
            onClick={() => bannerInputRef.current?.click()}
            disabled={uploadingBanner}
            className="px-3 py-1.5 rounded-xl bg-black/45 hover:bg-black/65 backdrop-blur-md text-white text-xs font-medium flex items-center gap-1.5 transition border border-white/15 cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" />
            {uploadingBanner ? 'Uploading...' : 'Banner Photo'}
          </button>
          <button
            type="button"
            onClick={() => setShowCustomizeModal(true)}
            className="px-3 py-1.5 rounded-xl bg-white/90 hover:bg-white text-neutral-900 text-xs font-semibold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
          >
            <Palette className="w-3.5 h-3.5" />
            Customize Profile
          </button>
        </div>
      </div>

      {/* Profile Identity Body */}
      <div className="px-6 sm:px-8 pb-8">
        {/* Overlapping Avatar + Badge Tray Row */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 sm:-mt-14 mb-5 relative z-10">
          {/* On phones the badge tray sits under the avatar instead of beside it, so it
              doesn't run up over the banner image. */}
          <div className="flex flex-col sm:flex-row items-start sm:items-end gap-3 sm:gap-4">
            {/* Avatar with hover camera */}
            <div className="relative group shrink-0">
              <div
                className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl p-1 bg-white dark:bg-neutral-900 shadow-md"
                style={{ boxShadow: `0 0 0 2px ${accentColor}25` }}
              >
                {profile.photoURL || user.photoURL ? (
                  <img
                    src={(profile.photoURL || user.photoURL) || undefined}
                    alt={profile.displayName}
                    className="w-full h-full rounded-2xl object-cover"
                  />
                ) : (
                  <div
                    className="w-full h-full rounded-2xl flex items-center justify-center text-3xl font-bold text-white"
                    style={{ backgroundColor: accentColor }}
                  >
                    {(profile.displayName || 'S').charAt(0).toUpperCase()}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                disabled={uploadingAvatar}
                className="absolute inset-1 rounded-2xl bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white text-[11px] font-medium cursor-pointer"
              >
                <Camera className="w-5 h-5 mb-0.5" />
                {uploadingAvatar ? '...' : 'Photo'}
              </button>

              {/* Status / Rank Corner Pill */}
              <div
                className="absolute -bottom-1 -right-1 w-8 h-8 rounded-xl bg-white dark:bg-neutral-800 shadow-sm border border-neutral-200 dark:border-neutral-700 flex items-center justify-center text-base"
                title={profile.rank}
              >
                {RANK_EMOJIS[profile.rank] || '🎓'}
              </div>
            </div>

            {/* Discord-Style Badge Tray */}
            <div className="flex flex-wrap items-center gap-1.5 pb-1">
              {profile.verificationStatus === 'verified' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 shadow-2xs">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  Verified Student
                </span>
              )}
              {profile.githubProfile?.username && (
                <a
                  href={profile.githubProfile.profileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-neutral-900 dark:bg-neutral-800 border dark:border-neutral-700 text-white hover:bg-neutral-800 dark:hover:bg-neutral-700 transition-colors shadow-2xs"
                  title="Connected GitHub Profile"
                >
                  <Github className="w-3.5 h-3.5" />
                  @{profile.githubProfile.displayUsername || profile.githubProfile.username}
                  {profile.githubProfile.isVerifiedOAuth && (
                    <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                  )}
                </a>
              )}
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700">
                <span>{RANK_EMOJIS[profile.rank] || '🎓'}</span>
                {profile.rank}
              </span>
              {profile.streakDays >= 2 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 border border-orange-200 dark:border-orange-800">
                  <Flame className="w-3.5 h-3.5 text-orange-500" />
                  {profile.streakDays}d Streak
                </span>
              )}
              {(profile.totalGoCoinsEarned || 0) > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  Season 1 Hunter
                </span>
              )}
            </div>
          </div>

          {/* Right: GoCoins & XP HUD Pills */}
          <div className="flex items-center gap-2.5 self-start sm:self-end">
            <button
              type="button"
              onClick={() => handleTabChange('wallet')}
              className="flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-gradient-to-r from-amber-50 to-yellow-50 dark:from-amber-950/30 dark:to-yellow-950/20 border border-amber-200/80 dark:border-amber-800/50 hover:border-amber-300 dark:hover:border-amber-700 transition text-left cursor-pointer"
            >
              <div className="w-7 h-7 rounded-xl bg-amber-400/20 flex items-center justify-center text-amber-700 dark:text-amber-300">
                <Coins className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-bold text-amber-900 dark:text-amber-200 leading-none">
                  {(profile.goCoins || 0).toLocaleString()} GC
                </div>
                <div className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 uppercase tracking-wider mt-0.5">
                  ≈ ₦{estimatedNaira.toLocaleString()}
                </div>
              </div>
            </button>

            <div className="flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-neutral-50 dark:bg-neutral-800/80 border border-neutral-200/80 dark:border-neutral-700">
              <div>
                <div className="text-sm font-bold text-neutral-900 dark:text-white leading-none">
                  {profile.xp.toLocaleString()} XP
                </div>
                <div className="text-[10px] font-semibold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider mt-0.5">
                  Reputation
                </div>
              </div>
            </div>
          </div>
        </div>

        {uploadError && (
          <p className="mb-3 text-xs text-red-500">{uploadError}</p>
        )}

        {/* Display Name + Department/Level + Bio */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-neutral-900 dark:text-white tracking-tight">
              {profile.displayName || 'Student'}
            </h1>
            {!profile.hasEditedDisplayName && (
              <button
                onClick={() => {
                  setNewName(profile.displayName || '');
                  setShowEditName(true);
                }}
                className="text-[11px] font-medium px-2.5 py-1 bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/40 transition-colors flex items-center gap-1 cursor-pointer"
              >
                <Edit2 className="w-3 h-3" /> Edit Name (1x)
              </button>
            )}
            {(profile.department || profile.academicLevel) && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 text-xs font-medium border border-transparent dark:border-neutral-700/60">
                <GraduationCap className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400" />
                {[profile.department, profile.academicLevel].filter(Boolean).join(' • ')}
              </span>
            )}
            <Link
              to={`/u/${profile.handle || profile.uid}`}
              className="text-[11px] font-semibold px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors"
            >
              {profile.handle ? `View public profile (@${profile.handle})` : 'View public profile'}
            </Link>
          </div>

          {/* Bio / About Me */}
          {profile.bio ? (
            <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed max-w-2xl bg-neutral-50/80 dark:bg-neutral-800/60 border border-neutral-100 dark:border-neutral-800 rounded-2xl px-4 py-3">
              {profile.bio}
            </p>
          ) : (
            <button
              type="button"
              onClick={() => setShowCustomizeModal(true)}
              className="text-xs text-neutral-400 dark:text-neutral-500 hover:text-neutral-600 dark:hover:text-neutral-300 italic transition-colors cursor-pointer"
            >
              + Add an "About Me" bio, department, or custom banner...
            </button>
          )}

          {/* Metadata strip */}
          <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-neutral-400 dark:text-neutral-500">
            <span className="flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5" /> {user.email}
            </span>
            <span className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" /> Joined {formatDate(profile.joinedAt).split(',')[0]}
            </span>
          </div>
        </div>

        {/* ── Profile Navigation Tabs ── */}
        <div className="flex items-center gap-2 mt-7 pt-6 border-t border-neutral-100 dark:border-neutral-800">
          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => handleTabChange('overview')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition flex items-center gap-2 whitespace-nowrap cursor-pointer ${activeTab === 'overview'
              ? 'bg-neutral-900 dark:bg-neutral-800 text-white shadow-xs border dark:border-neutral-700'
              : 'text-neutral-500 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-neutral-100'
              }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span className="sm:hidden">Overview</span>
            <span className="hidden sm:inline">Overview & Projects</span>
          </motion.button>
          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => handleTabChange('wallet')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition flex items-center gap-2 whitespace-nowrap cursor-pointer ${activeTab === 'wallet'
              ? 'bg-neutral-900 dark:bg-neutral-800 text-white shadow-xs border dark:border-neutral-700'
              : 'text-neutral-500 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-neutral-100'
              }`}
          >
            <Coins className="w-3.5 h-3.5 text-amber-500" />
            <span className="sm:hidden">Wallet & Payday</span>
            <span className="hidden sm:inline">GoCoins Wallet & Payday Setup</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${isFullyQualifiedForPayday
                ? 'bg-emerald-500/20 text-emerald-400'
                : activeTab === 'wallet'
                  ? 'bg-white/20 text-white'
                  : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                }`}
            >
              {isFullyQualifiedForPayday ? 'Qualified' : `${completedStepsCount}/3`}
            </span>
          </motion.button>
        </div>
      </div>
    </div>
  );
}
