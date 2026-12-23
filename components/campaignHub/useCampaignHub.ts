import { useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import type { Project } from '../../types';
import type { Campaign } from '../../shared/campaigns';
import type { CampaignHubTab } from '../CampaignBanner';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../Toast';
import { useEscapeKey } from '../../utils/useEscapeKey';
import { useCampaignProgress } from './useCampaignProgress';
import { useCampaignSubmissions } from './useCampaignSubmissions';
import { useQuestChecker } from './useQuestChecker';
import { useCampaignTeam } from './useCampaignTeam';
import { useCampaignEntryForm } from './useCampaignEntryForm';

/**
 * Everything the campaign window shows and does, gathered for its tabs. The parts
 * live in the hooks next to this file (moved out of CampaignHubModal.tsx unchanged).
 */
export function useCampaignHub({
  initialTab,
  campaign,
  onClose,
  onRequireAuth,
  onOpenSubmitModal,
  projects,
  userVotes,
}: {
  initialTab: CampaignHubTab;
  campaign: Campaign | null;
  onClose: () => void;
  onRequireAuth: () => void;
  onOpenSubmitModal?: () => void;
  projects: Project[];
  userVotes: Set<string>;
}) {
  const { user, profile, connectGitHubWithOAuth } = useAuth();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<CampaignHubTab>(initialTab);
  useEscapeKey(onClose);
  const [connectingGitHub, setConnectingGitHub] = useState(false);
  const [adminPreviewUnlocked, setAdminPreviewUnlocked] = useState(false);
  const reduceMotion = useReducedMotion();

  const progress = useCampaignProgress({ user, profile, projects, userVotes, campaign, adminPreviewUnlocked });
  const submissionState = useCampaignSubmissions(user, campaign, onRequireAuth);
  const quests = useQuestChecker(onRequireAuth, progress);
  const teamState = useCampaignTeam(user, campaign, progress.now);
  const entryForm = useCampaignEntryForm(campaign, progress, teamState.readyTeam, onRequireAuth, setActiveTab);

  const handleConnectGitHub = async () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    setConnectingGitHub(true);
    try {
      await connectGitHubWithOAuth();
      toast('GitHub account connected!', 'success');
    } catch (err: any) {
      toast(err?.message || 'Failed to connect GitHub', 'error');
    } finally {
      setConnectingGitHub(false);
    }
  };

  return {
    ...progress,
    ...submissionState,
    ...quests,
    ...entryForm,
    teamState,
    user,
    profile,
    campaign,
    onClose,
    onRequireAuth,
    onOpenSubmitModal,
    projects,
    userVotes,
    activeTab,
    setActiveTab,
    connectingGitHub,
    adminPreviewUnlocked,
    setAdminPreviewUnlocked,
    reduceMotion,
    handleConnectGitHub,
  };
}
export type CampaignHub = ReturnType<typeof useCampaignHub>;
