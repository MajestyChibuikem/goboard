import React from 'react';
import { type Campaign } from '../../shared/campaigns';
import { Lock, ArrowRight, Terminal } from 'lucide-react';
import type { CampaignHub } from './useCampaignHub';

/** Part of the campaign window (moved out of CampaignHubModal.tsx unchanged). */
export function LockedCampaignVault({ hub }: { hub: CampaignHub }) {
  const { campaign, campaignXpPercent, isQuest1Done, isQuest2Done, minXp, profile, seasonLabel, setActiveTab, setAdminPreviewUnlocked, userXp } = hub;

  return (
    <div className="p-6 sm:p-8 rounded-2xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 space-y-6 text-center max-w-xl mx-auto my-4">
      <div className="w-12 h-12 rounded-xl bg-neutral-200/70 dark:bg-neutral-800 flex items-center justify-center mx-auto text-neutral-600 dark:text-neutral-300">
        <Lock className="w-5 h-5" />
      </div>
      <div className="space-y-1.5">
        <div className="text-[11px] font-mono font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
          {seasonLabel} · Campaign
        </div>
        <h3 className="text-xl font-bold tracking-tight text-neutral-900 dark:text-white">
          Unlocks at {minXp} XP
        </h3>
        <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 max-w-md mx-auto leading-relaxed">
          Reach <strong>{minXp} XP</strong> to unlock the campaign brief, requirements and entry form.
        </p>
      </div>

      {/* Live XP Progress Bar */}
      <div className="max-w-md mx-auto bg-white dark:bg-neutral-950 p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800 space-y-3 text-left">
        <div className="flex items-center justify-between text-xs font-semibold">
          <span className="text-neutral-600 dark:text-neutral-400">Qualification Progress</span>
          <span className="font-mono text-neutral-900 dark:text-white tabular-nums">
            {userXp} / {minXp} XP ({campaignXpPercent}%)
          </span>
        </div>
        <div className="w-full h-2 bg-neutral-200 dark:bg-neutral-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-neutral-900 dark:bg-white rounded-full transition-[width] duration-500"
            style={{ width: `${campaignXpPercent}%` }}
          />
        </div>
        <div className="divide-y divide-neutral-100 dark:divide-neutral-800/80 pt-1 text-xs text-neutral-600 dark:text-neutral-400">
          <div className="py-1.5 flex items-center justify-between">
            <span>1. Complete Onboarding Setup</span>
            <span className="font-mono font-semibold text-neutral-900 dark:text-neutral-200">
              {profile?.onboardingCompletedAt ? '✓ +25 XP' : '+25 XP'}
            </span>
          </div>
          <div className="py-1.5 flex items-center justify-between">
            <span>2. Pass Quest 01: Baby Steps</span>
            <span className="font-mono font-semibold text-neutral-900 dark:text-neutral-200">
              {isQuest1Done ? '✓ +25 XP' : '+25 XP'}
            </span>
          </div>
          <div className="py-1.5 flex items-center justify-between">
            <span>3. Pass Quest 02: 0x00. Shell Basics</span>
            <span className="font-mono font-semibold text-neutral-900 dark:text-neutral-200">
              {isQuest2Done ? '✓ +50 XP' : '+50 XP'}
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={() => setActiveTab('quests')}
          className="px-5 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 font-semibold text-xs sm:text-sm transition-colors inline-flex items-center gap-2 cursor-pointer"
        >
          <Terminal className="w-4 h-4" />
          Go to Quests
          <ArrowRight className="w-3.5 h-3.5" />
        </button>

        {profile?.isAdmin && (
          <button
            type="button"
            onClick={() => setAdminPreviewUnlocked(true)}
            className="px-4 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 hover:bg-white dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300 font-medium text-xs transition-colors cursor-pointer"
          >
            Admin Preview
          </button>
        )}
      </div>
    </div>
  );
}
