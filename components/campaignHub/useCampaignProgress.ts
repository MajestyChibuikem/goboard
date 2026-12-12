import { useMemo } from 'react';
import type { User } from 'firebase/auth';
import type { Project } from '../../types';
import type { UserProfile } from '../../contexts/AuthContext';
import { campaignPhase, canVoteInCampaign, type Campaign } from '../../shared/campaigns';
import { useNow } from '../CampaignCountdown';

// Moved out of CampaignHubModal.tsx unchanged.

/** Starter checklist, quest progress, and whether the campaign is open and unlocked. */
export function useCampaignProgress({
  user,
  profile,
  projects,
  userVotes,
  campaign,
  adminPreviewUnlocked,
}: {
  user: User | null;
  profile: UserProfile | null;
  projects: Project[];
  userVotes: Set<string>;
  campaign: Campaign | null;
  adminPreviewUnlocked: boolean;
}) {
  // Starter Checklist & Quest Progress
  const isForgeConnected = Boolean(profile?.githubProfile?.username);
  const userProjects = useMemo(
    () => (user ? projects.filter((p) => p.authorUid === user.uid) : []),
    [projects, user]
  );
  const isFirstShipDone = userProjects.length > 0;
  const scoutCount = userVotes ? Math.min(userVotes.size, 3) : 0;
  const isCampusScoutDone = scoutCount >= 3;
  const isOpenSourcePioneerDone = userProjects.some((p) => p.openToContributions);

  const completedQuests = profile?.completedQuests || [];
  const isQuest1Done = completedQuests.includes('quest_1_baby_steps');
  const isQuest2Done = completedQuests.includes('quest_2_shell_basics');

  const now = useNow(30_000);
  const phase = campaign ? campaignPhase(campaign, now) : null;
  const votingOpen = campaign ? canVoteInCampaign(campaign, now) : false;
  const minXp = campaign?.minXp ?? 100;
  const seasonLabel = `Season ${campaign?.season ?? 1}`;

  const userXp = profile?.xp || 0;
  const hasRequiredXp = userXp >= minXp;
  const isCampaignUnlocked = hasRequiredXp || (Boolean(profile?.isAdmin) && adminPreviewUnlocked);
  const campaignXpPercent = minXp > 0 ? Math.min(100, Math.round((userXp / minXp) * 100)) : 100;

  return {
    isForgeConnected,
    userProjects,
    isFirstShipDone,
    scoutCount,
    isCampusScoutDone,
    isOpenSourcePioneerDone,
    completedQuests,
    isQuest1Done,
    isQuest2Done,
    now,
    phase,
    votingOpen,
    minXp,
    seasonLabel,
    userXp,
    hasRequiredXp,
    isCampaignUnlocked,
    campaignXpPercent,
  };
}
export type CampaignProgress = ReturnType<typeof useCampaignProgress>;
