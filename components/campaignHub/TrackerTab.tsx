import React from 'react';
import { needsQualifier, rubricTotal, type Campaign } from '../../shared/campaigns';
import { teamButtonLabel } from '../../shared/campaignQualifiers';
import { teamRuleText } from '../../shared/campaignTeams';
import { CampaignCountdown, PHASE_LABEL } from '../CampaignCountdown';
import { SimpleMarkdown } from '../SimpleMarkdown';
import {
  Clock,
  Unlock,
  ArrowRight,
  Trophy,
  Award,
  Users,
  GitPullRequest,
  Globe,
} from 'lucide-react';
import type { CampaignHub } from './useCampaignHub';
import { LockedCampaignVault } from './LockedCampaignVault';

/** Part of the campaign window (moved out of CampaignHubModal.tsx unchanged). */
export function TrackerTab({ hub, campaign }: { hub: CampaignHub; campaign: Campaign }) {
  const { isCampaignUnlocked, phase, seasonLabel, setActiveTab, winners } = hub;

  return (
    <div>
      {!isCampaignUnlocked ? (
        <LockedCampaignVault hub={hub} />
      ) : (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-gradient-to-br from-neutral-900 via-neutral-900 to-neutral-950 text-white border border-neutral-800 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold border border-emerald-500/30">
                <Unlock className="w-3.5 h-3.5" /> {seasonLabel} · {phase ? PHASE_LABEL[phase] : ''}
              </span>
              <CampaignCountdown campaign={campaign} className="text-xs font-semibold text-neutral-300" />
            </div>
            <h3 className="text-2xl font-extrabold">{campaign.title}</h3>
            {campaign.tagline && (
              <p className="text-xs sm:text-sm text-neutral-300 leading-relaxed">{campaign.tagline}</p>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div className="md:col-span-3 p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
              {campaign.briefMarkdown.trim() ? (
                <SimpleMarkdown source={campaign.briefMarkdown} />
              ) : (
                <p className="text-sm text-neutral-500">The full brief is coming soon.</p>
              )}
            </div>

            <div className="md:col-span-2 space-y-4">
              {campaign.rubric.length > 0 && (
                <div className="p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 space-y-3">
                  <h4 className="text-sm font-extrabold text-neutral-900 dark:text-white flex items-center gap-2">
                    <Award className="w-4 h-4 text-emerald-500" />
                    {rubricTotal(campaign.rubric)}-Point Judging Rubric
                  </h4>
                  <div className="space-y-2 text-xs">
                    {campaign.rubric.map((r, i) => (
                      <div key={i} className="flex justify-between gap-3 p-2 rounded-lg bg-neutral-50 dark:bg-neutral-950">
                        <span className="font-semibold">{r.label}</span>
                        <span className="font-extrabold text-amber-600 shrink-0">{r.points} pts</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {campaign.rewards.length > 0 && (
                <div className="p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 space-y-3">
                  <h4 className="text-sm font-extrabold text-neutral-900 dark:text-white flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-amber-500" />
                    Rewards
                  </h4>
                  <ul className="space-y-1.5 text-xs text-neutral-600 dark:text-neutral-400">
                    {campaign.rewards.map((r, i) => (
                      <li key={i}>• {r}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 text-xs text-neutral-600 dark:text-neutral-400 space-y-1">
                <div className="flex items-center gap-2"><Users className="w-3.5 h-3.5 shrink-0" /> {teamRuleText(campaign)}</div>
                {needsQualifier(campaign) && campaign.qualifierClosesAt && <div className="flex items-center gap-2"><Clock className="w-3.5 h-3.5 shrink-0" /> Qualifier closes {new Date(campaign.qualifierClosesAt).toLocaleString()}</div>}
                {campaign.teamMode === 'team' && campaign.teamsLockAt && <div className="flex items-center gap-2"><Clock className="w-3.5 h-3.5 shrink-0" /> Teams lock {new Date(campaign.teamsLockAt).toLocaleString()}</div>}
                {campaign.maxChanges > 0 && <div className="flex items-center gap-2"><GitPullRequest className="w-3.5 h-3.5 shrink-0" /> Up to {campaign.maxChanges} changes judged, one pull request each</div>}
                {campaign.needsAppUrl && <div className="flex items-center gap-2"><Globe className="w-3.5 h-3.5 shrink-0" /> Your app must be online for the judges</div>}
                {campaign.opensAt && <div className="flex items-center gap-2"><Clock className="w-3.5 h-3.5" /> Opens {new Date(campaign.opensAt).toLocaleString()}</div>}
                {campaign.closesAt && <div className="flex items-center gap-2"><Clock className="w-3.5 h-3.5" /> Closes {new Date(campaign.closesAt).toLocaleString()}</div>}
                {campaign.judgingEndsAt && <div className="flex items-center gap-2"><Trophy className="w-3.5 h-3.5" /> Winners by {new Date(campaign.judgingEndsAt).toLocaleDateString()}</div>}
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            {teamButtonLabel(campaign, hub.now) ? (
              <button
                type="button"
                onClick={() => setActiveTab('team')}
                className="px-5 py-2.5 rounded-xl bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 font-extrabold text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer"
              >
                {teamButtonLabel(campaign, hub.now)} <ArrowRight className="w-4 h-4" />
              </button>
            ) : phase === 'open' ? (
              <button
                type="button"
                onClick={() => setActiveTab('upload')}
                className="px-5 py-2.5 rounded-xl bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 font-extrabold text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer"
              >
                Proceed to Entry Form <ArrowRight className="w-4 h-4" />
              </button>
            ) : phase === 'closed' ? (
              <button
                type="button"
                onClick={() => setActiveTab('submissions')}
                className="px-5 py-2.5 rounded-xl bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 font-extrabold text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer"
              >
                Ended. See winners <ArrowRight className="w-4 h-4" />
              </button>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
