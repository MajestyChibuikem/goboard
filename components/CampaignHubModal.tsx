import React from 'react';
import { m as motion } from 'framer-motion';
import { CampaignConfig, Project } from '../types';
import { CampaignHubTab } from './CampaignBanner';
import { type Campaign } from '../shared/campaigns';
import {
  X,
  Target,
  Lock,
  Trophy,
  Terminal,
  Palette,
  Users,
} from 'lucide-react';
import { useCampaignHub } from './campaignHub/useCampaignHub';
import { closeOnBackdrop } from '../utils/closeOnBackdrop';
import { QuestsTab } from './campaignHub/QuestsTab';
import { TrackerTab } from './campaignHub/TrackerTab';
import { UploadTab } from './campaignHub/UploadTab';
import { TeamTab } from './campaignHub/TeamTab';
import { SubmissionsTab } from './campaignHub/SubmissionsTab';

const MODAL_ANIM_MS = 180;

interface CampaignHubModalProps {
  initialTab?: CampaignHubTab;
  campaignConfig: CampaignConfig;
  /** The featured campaign, or null when none is published. */
  campaign: Campaign | null;
  onClose: () => void;
  onOpenPaydaySetup: () => void;
  onRequireAuth: () => void;
  onOpenSubmitModal?: () => void;
  projects?: Project[];
  userVotes?: Set<string>;
  onVoteProject?: (e: React.MouseEvent, projectId: string) => void;
}

export const CampaignHubModal: React.FC<CampaignHubModalProps> = ({
  initialTab = 'quests',
  campaign,
  onClose,
  onRequireAuth,
  onOpenSubmitModal,
  projects = [],
  userVotes = new Set(),
}) => {
  const hub = useCampaignHub({ initialTab, campaign, onClose, onRequireAuth, onOpenSubmitModal, projects, userVotes });
  const { activeTab, isCampaignUnlocked, minXp, reduceMotion, seasonLabel, setActiveTab, submissions, userXp } = hub;

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60"
      {...closeOnBackdrop(onClose)}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: MODAL_ANIM_MS / 1000, ease: 'easeOut' }}
    >
      <motion.div
        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: 8 }}
        transition={{ duration: MODAL_ANIM_MS / 1000, ease: [0.2, 0.8, 0.2, 1] }}
        style={{ willChange: 'transform, opacity' }}
        className="w-full max-w-4xl h-[min(90vh,860px)] bg-white dark:bg-neutral-950 rounded-3xl border border-neutral-200 dark:border-neutral-800 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Top Modal Header */}
        <div className="p-5 sm:p-6 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-4 bg-neutral-50/70 dark:bg-neutral-900/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 flex items-center justify-center font-black shadow-xs">
              <Terminal className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-xl font-bold tracking-tight text-neutral-900 dark:text-white">
                  {seasonLabel} · Quests &amp; Campaign
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-neutral-200/70 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
                  {userXp} XP
                </span>
              </div>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {!campaign
                  ? 'GoQuests auto-grader. No campaign is running right now.'
                  : isCampaignUnlocked
                  ? `GoQuests auto-grader and ${campaign.title}`
                  : `Complete technical quests to reach ${minXp} XP and unlock the campaign`}
              </p>
            </div>
          </div>

          <button aria-label="Close"
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-neutral-200/70 dark:bg-neutral-800 hover:bg-neutral-300 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-300 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 sm:px-6 pt-3 border-b border-neutral-200 dark:border-neutral-800 flex items-center gap-2 overflow-x-auto bg-neutral-50/40 dark:bg-neutral-900/30">
          {(campaign ? [
            { id: 'quests' as CampaignHubTab, label: 'Quests', icon: Terminal },
            {
              id: 'tracker' as CampaignHubTab,
              label: 'Campaign Brief',
              icon: isCampaignUnlocked ? Target : Lock,
            },
            ...(campaign.teamMode === 'team'
              ? [{ id: 'team' as CampaignHubTab, label: 'Your Team', icon: isCampaignUnlocked ? Users : Lock }]
              : []),
            {
              id: 'upload' as CampaignHubTab,
              label: 'Submit Entry',
              icon: isCampaignUnlocked ? Palette : Lock,
            },
            {
              id: 'submissions' as CampaignHubTab,
              label: isCampaignUnlocked ? `Submissions (${submissions.length})` : 'Submissions',
              icon: isCampaignUnlocked ? Trophy : Lock,
            },
          ] : [
            // No campaign running: one "Campaign" tab instead of three tabs that all say so.
            { id: 'quests' as CampaignHubTab, label: 'Quests', icon: Terminal },
            { id: 'tracker' as CampaignHubTab, label: 'Campaign', icon: Trophy },
          ]).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id || (!campaign && tab.id === 'tracker' && activeTab !== 'quests');
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                  active
                    ? 'border-neutral-900 dark:border-white text-neutral-900 dark:text-white'
                    : 'border-transparent text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {/* ─────────────────────────────────────────────────────────────────
              TAB 1: GOQUESTS & AUTOMATED GITHUB CHECKER
             ───────────────────────────────────────────────────────────────── */}
          {activeTab === 'quests' && (
            <QuestsTab hub={hub} />
          )}

          {/* ─────────────────────────────────────────────────────────────────
              CAMPAIGN TABS: brief, entry form and showcase
             ───────────────────────────────────────────────────────────────── */}
          {activeTab !== 'quests' && !campaign && (
            <div className="p-10 text-center rounded-2xl border border-dashed border-neutral-200 dark:border-neutral-800 space-y-2 max-w-xl mx-auto">
              <Trophy className="w-8 h-8 text-neutral-400 mx-auto" />
              <div className="text-sm font-bold text-neutral-800 dark:text-neutral-200">No campaign running right now</div>
              <p className="text-xs text-neutral-500">
                Keep earning XP with quests. The next campaign will show up here as soon as it's announced.
              </p>
            </div>
          )}

          {activeTab === 'tracker' && campaign && (
            <TrackerTab hub={hub} campaign={campaign} />
          )}

          {activeTab === 'team' && campaign && (
            <TeamTab hub={hub} campaign={campaign} />
          )}

          {activeTab === 'upload' && campaign && (
            <UploadTab hub={hub} campaign={campaign} />
          )}

          {activeTab === 'submissions' && campaign && (
            <SubmissionsTab hub={hub} campaign={campaign} />
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};
