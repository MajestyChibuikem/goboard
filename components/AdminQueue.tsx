import React, { useState } from 'react';
import { Project } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { Button } from './Button';
import {
  ArrowLeft,
  X,
  Shield,
  BookOpen,
  Layers,
  FileText,
  BadgeCheck,
  Coins,
  Trophy,
  Zap,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  BarChart3,
} from 'lucide-react';

interface AdminQueueProps {
  onBack: () => void;
  onProjectClick: (project: Project) => void;
}

import type { AdminTab } from './admin/adminTabs';
import { useAnalytics } from './admin/useAnalytics';
import { useCampaignSettings } from './admin/useCampaignSettings';
import { useCampaignEntries } from './admin/useCampaignEntries';
import { useExamPapers } from './admin/useExamPapers';
import { useIdVerification } from './admin/useIdVerification';
import { usePayday } from './admin/usePayday';
import { useProjectQueue } from './admin/useProjectQueue';
import { useWritingQueue } from './admin/useWritingQueue';
import { useLightbox } from './admin/useLightbox';
import { useXpAudit } from './admin/useXpAudit';
import { AnalyticsTab } from './admin/AnalyticsTab';
import { XpHistoryTab } from './admin/XpHistoryTab';
import { DesignCampaignTab } from './admin/DesignCampaignTab';
import { ExamPapersTab } from './admin/ExamPapersTab';
import { IdVerificationTab } from './admin/IdVerificationTab';
import { PaydayTab } from './admin/PaydayTab';
import { ProjectsTab } from './admin/ProjectsTab';
import { LiteratureTab } from './admin/LiteratureTab';

export const AdminQueue: React.FC<AdminQueueProps> = ({
  onBack,
  onProjectClick,
}) => {
  const { profile, loading: authLoading } = useAuth();

  const [activeTab, setActiveTab] = useState<AdminTab>('analytics');
  const analytics = useAnalytics();
  const settings = useCampaignSettings();
  const { campaignConfig } = settings;
  const entries = useCampaignEntries();
  const papers = useExamPapers(campaignConfig);
  const ids = useIdVerification();
  const payday = usePayday(campaignConfig);
  const queue = useProjectQueue();
  const writings = useWritingQueue();
  const lightbox = useLightbox();
  const xp = useXpAudit(activeTab);

  if (authLoading) {
    return (
      <div className="animate-fade-up text-center py-20 flex flex-col items-center justify-center gap-3">
        <div className="w-8 h-8 border-3 border-gouni-primary dark:border-blue-400 border-t-transparent dark:border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-neutral-500 font-medium">Verifying administrator access...</p>
      </div>
    );
  }

  if (!profile?.isAdmin) {
    return (
      <div className="animate-fade-up text-center py-20">
        <Shield className="w-12 h-12 text-neutral-300 dark:text-neutral-600 mx-auto mb-4" />
        <h2 className="text-lg font-bold text-neutral-900 dark:text-white mb-1">
          Admin Access Required
        </h2>
        <p className="text-[13px] text-neutral-400">
          You don&apos;t have permission to view this page.
        </p>
      </div>
    );
  }

  const { pendingCampaignCount } = entries;
  const { pendingPaperCount } = papers;
  const { pendingVerifications } = ids;
  const { pendingProjects, showResetConfirm, setShowResetConfirm, processing, handleResetDatabase } = queue;
  const { pendingWritings } = writings;
  const { xpAuditUsers, xpHistoryEvents, xpAuditLoaded } = xp;
  const { qualifiedPaydayUsers } = payday;
  const { lightboxImages, setLightboxImages, lightboxIndex, setLightboxIndex, lightboxCaption } = lightbox;

  const totalPending =
    pendingCampaignCount +
    pendingPaperCount +
    pendingVerifications.length +
    pendingProjects.length +
    pendingWritings.length;

  return (
    <div className="animate-fade-up">
      <button
        onClick={onBack}
        className="flex items-center gap-1.5 text-[13px] font-medium text-neutral-400 hover:text-neutral-900 dark:hover:text-white transition-colors mb-8 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to projects
      </button>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 bg-amber-100 dark:bg-amber-950/60 rounded-2xl flex items-center justify-center">
            <Shield className="w-5 h-5 text-amber-700 dark:text-amber-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">
              Admin Command & Campaign Center
            </h1>
            <p className="text-[13px] text-neutral-400 dark:text-neutral-500">
              {totalPending} item{totalPending !== 1 ? 's' : ''} awaiting admin
              action across queues
            </p>
          </div>
        </div>

        {/* Live Exchange Rate Summary Pill */}
        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 text-xs font-bold text-amber-900 dark:text-amber-300 w-fit">
          <Coins className="w-4 h-4 text-amber-500" />
          <span>
            500 GC = ₦{campaignConfig.nairaPer500Coins.toLocaleString()}
          </span>
          <span className="text-amber-300 dark:text-amber-600">•</span>
          <span>
            Payday:{' '}
            {new Date(campaignConfig.paydayDate).toLocaleDateString()}
          </span>
        </div>
      </div>

      {/* Tab switcher */}
      <div className="flex flex-wrap items-center gap-1 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-1.5 rounded-2xl mb-6 w-fit">
        <button
          onClick={() => setActiveTab('analytics')}
          className={`flex items-center gap-2 px-4 py-2 text-[13px] font-semibold rounded-xl transition cursor-pointer ${
            activeTab === 'analytics'
              ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 shadow-sm'
              : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
          }`}
        >
          <BarChart3 className="w-3.5 h-3.5 text-amber-500" />
          Analytics
          {/* No count badge: amber badges on these tabs mean "needs your action". */}
        </button>

        <button
          onClick={() => setActiveTab('design-campaign')}
          className={`flex items-center gap-2 px-4 py-2 text-[13px] font-semibold rounded-xl transition cursor-pointer ${
            activeTab === 'design-campaign'
              ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 shadow-sm'
              : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
          }`}
        >
          <Trophy className="w-3.5 h-3.5" />
          Campaigns
          {pendingCampaignCount > 0 && (
            <span
              className={`ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                activeTab === 'design-campaign'
                  ? 'bg-amber-400 text-neutral-950'
                  : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
              }`}
            >
              {pendingCampaignCount}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('exam-papers')}
          className={`flex items-center gap-2 px-4 py-2 text-[13px] font-semibold rounded-xl transition cursor-pointer ${
            activeTab === 'exam-papers'
              ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 shadow-sm'
              : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          Exam Papers
          {pendingPaperCount > 0 && (
            <span
              className={`ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                activeTab === 'exam-papers'
                  ? 'bg-amber-400 text-neutral-950'
                  : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
              }`}
            >
              {pendingPaperCount}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('id-verification')}
          className={`flex items-center gap-2 px-4 py-2 text-[13px] font-semibold rounded-xl transition cursor-pointer ${
            activeTab === 'id-verification'
              ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 shadow-sm'
              : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
          }`}
        >
          <BadgeCheck className="w-3.5 h-3.5" />
          ID Verification
          {pendingVerifications.length > 0 && (
            <span
              className={`ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                activeTab === 'id-verification'
                  ? 'bg-amber-400 text-neutral-950'
                  : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
              }`}
            >
              {pendingVerifications.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('payday')}
          className={`flex items-center gap-2 px-4 py-2 text-[13px] font-semibold rounded-xl transition cursor-pointer ${
            activeTab === 'payday'
              ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 shadow-sm'
              : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
          }`}
        >
          <Coins className="w-3.5 h-3.5" />
          Payday & Economy
          {qualifiedPaydayUsers.length > 0 && (
            <span
              className={`ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                activeTab === 'payday'
                  ? 'bg-emerald-400 text-neutral-950'
                  : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
              }`}
            >
              {qualifiedPaydayUsers.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('projects')}
          className={`flex items-center gap-2 px-4 py-2 text-[13px] font-semibold rounded-xl transition cursor-pointer ${
            activeTab === 'projects'
              ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 shadow-sm'
              : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          Projects
          {pendingProjects.length > 0 && (
            <span
              className={`ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                activeTab === 'projects'
                  ? 'bg-white/20 dark:bg-neutral-900/20 text-white dark:text-neutral-900'
                  : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
              }`}
            >
              {pendingProjects.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('literature')}
          className={`flex items-center gap-2 px-4 py-2 text-[13px] font-semibold rounded-xl transition cursor-pointer ${
            activeTab === 'literature'
              ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 shadow-sm'
              : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          Literature
          {pendingWritings.length > 0 && (
            <span
              className={`ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                activeTab === 'literature'
                  ? 'bg-white/20 dark:bg-neutral-900/20 text-white dark:text-neutral-900'
                  : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
              }`}
            >
              {pendingWritings.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('xp-history')}
          className={`flex items-center gap-2 px-4 py-2 text-[13px] font-semibold rounded-xl transition cursor-pointer ${
            activeTab === 'xp-history'
              ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 shadow-sm'
              : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
          }`}
        >
          <Zap className="w-3.5 h-3.5 text-amber-500" />
          XP History
          {!xpAuditLoaded ? null : xpAuditUsers.filter((u) => u.uncreditedXp > 0 || u.events.some((e) => e.status === 'uncredited')).length > 0 ? (
            <span
              className={`ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                activeTab === 'xp-history'
                  ? 'bg-amber-400 text-neutral-950'
                  : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
              }`}
            >
              {xpAuditUsers.filter((u) => u.uncreditedXp > 0 || u.events.some((e) => e.status === 'uncredited')).length}
            </span>
          ) : (
            <span
              className={`ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                activeTab === 'xp-history'
                  ? 'bg-white/20 dark:bg-neutral-900/20 text-white dark:text-neutral-900'
                  : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
              }`}
            >
              {xpHistoryEvents.length}
            </span>
          )}
        </button>
      </div>

      {activeTab === 'analytics' && <AnalyticsTab analytics={analytics} />}

      {activeTab === 'xp-history' && <XpHistoryTab xp={xp} />}

      {activeTab === 'design-campaign' && <DesignCampaignTab entries={entries} lightbox={lightbox} />}

      {activeTab === 'exam-papers' && <ExamPapersTab papers={papers} campaignConfig={campaignConfig} openLightbox={lightbox.openLightbox} />}

      {activeTab === 'id-verification' && <IdVerificationTab ids={ids} openLightbox={lightbox.openLightbox} />}

      {activeTab === 'payday' && <PaydayTab payday={payday} settings={settings} />}

      {activeTab === 'projects' && <ProjectsTab queue={queue} onProjectClick={onProjectClick} />}

      {activeTab === 'literature' && <LiteratureTab writings={writings} />}

      {/* Lightbox Modal for inspecting Exam Paper pages & Student ID Cards */}
      {lightboxImages.length > 0 && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
          onClick={() => setLightboxImages([])}
        >
          <div
            className="relative max-w-4xl w-full bg-neutral-950 rounded-3xl overflow-hidden border border-white/15 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 bg-black/60 text-white border-b border-white/10">
              <div className="text-xs sm:text-sm font-bold truncate pr-4">
                {lightboxCaption}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={lightboxImages[lightboxIndex]}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-white"
                >
                  Open Original <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <button aria-label="Close"
                  type="button"
                  onClick={() => setLightboxImages([])}
                  className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="relative flex items-center justify-center bg-neutral-900 min-h-[50vh] max-h-[80vh]">
              {lightboxImages.length > 1 && (
                <button aria-label="Previous image"
                  type="button"
                  disabled={lightboxIndex === 0}
                  onClick={() =>
                    setLightboxIndex((i) => Math.max(0, i - 1))
                  }
                  className="absolute left-4 p-2.5 rounded-full bg-black/70 hover:bg-black text-white disabled:opacity-30 cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}

              <img
                src={lightboxImages[lightboxIndex]}
                alt="Inspection view"
                className="max-h-[78vh] w-auto object-contain mx-auto"
              />

              {lightboxImages.length > 1 && (
                <button aria-label="Next image"
                  type="button"
                  disabled={lightboxIndex === lightboxImages.length - 1}
                  onClick={() =>
                    setLightboxIndex((i) =>
                      Math.min(lightboxImages.length - 1, i + 1)
                    )
                  }
                  className="absolute right-4 p-2.5 rounded-full bg-black/70 hover:bg-black text-white disabled:opacity-30 cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Reset Database Confirmation Modal */}
      {import.meta.env.DEV && showResetConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setShowResetConfirm(false)}
          />
          <div className="relative bg-white dark:bg-neutral-900 rounded-2xl shadow-float w-full max-w-sm animate-fade-up border border-neutral-200 dark:border-neutral-800">
            <div className="flex items-center justify-between p-6 border-b border-neutral-100 dark:border-neutral-800">
              <h2 className="text-lg font-bold text-neutral-900 dark:text-white">
                Reset Database?
              </h2>
              <button aria-label="Close"
                onClick={() => setShowResetConfirm(false)}
                className="p-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-5 h-5 text-neutral-400 dark:text-neutral-500" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-xl p-4">
                <p className="text-[13px] text-red-800 dark:text-red-300">
                  ⚠️ <strong>This action cannot be undone.</strong> This will
                  permanently delete all projects, votes, and comments. User
                  accounts will be preserved.
                </p>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => setShowResetConfirm(false)}
                  className="flex-1 px-4 py-2.5 border border-neutral-200 dark:border-neutral-700 rounded-xl text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <Button
                  onClick={handleResetDatabase}
                  disabled={processing === 'reset'}
                  className="flex-1 rounded-xl bg-red-600 hover:bg-red-700"
                  isLoading={processing === 'reset'}
                >
                  Reset Now
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
