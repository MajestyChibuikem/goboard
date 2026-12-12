import { useState } from 'react';
import { QuestTaskCheckResult, type QuestId } from '../../shared/questsConfig';
import { runQuestChecker } from '../../services/xpClient';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../Toast';
import type { CampaignProgress } from './useCampaignProgress';

// Moved out of CampaignHubModal.tsx unchanged.

/** Running the GoQuests checker and keeping each quest's output. */
export function useQuestChecker(onRequireAuth: () => void, { isForgeConnected, completedQuests }: CampaignProgress) {
  const { user, profile, updateLocalProfile, refreshProfile } = useAuth();
  const { toast } = useToast();
  // Active Quest Checker state
  const [checkingQuestId, setCheckingQuestId] = useState<string | null>(null);
  const [questCheckOutputs, setQuestCheckOutputs] = useState<
    Record<
      string,
      {
        allPassed: boolean;
        xpAwarded: number;
        repoUrl?: string;
        results: QuestTaskCheckResult[];
      }
    >
  >({});

  const handleRunChecker = async (questId: QuestId) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!isForgeConnected) {
      toast('Please link your GitHub account first so the Checker can inspect your GoQuests repo.', 'error');
      return;
    }

    setCheckingQuestId(questId);
    try {
      const res = await runQuestChecker(questId);
      setQuestCheckOutputs((prev) => ({
        ...prev,
        [questId]: {
          allPassed: res.allPassed,
          xpAwarded: res.xpAwarded || 0,
          repoUrl: res.repoUrl,
          results: res.results || [],
        },
      }));

      if (res.allPassed) {
        const updatedQuests = Array.from(new Set([...completedQuests, questId]));
        const effectiveXp =
          typeof res.newTotalXp === 'number'
            ? res.newTotalXp
            : (profile?.xp || 0) + (res.xpAwarded || 0);
        const effectiveSeasonXp =
          typeof res.newTotalSeasonXp === 'number'
            ? res.newTotalSeasonXp
            : (profile?.seasonXp || 0) + (res.xpAwarded || 0);

        updateLocalProfile({
          completedQuests: updatedQuests,
          ...(res.xpAwarded > 0 || typeof res.newTotalXp === 'number'
            ? {
                xp: effectiveXp,
                seasonXp: effectiveSeasonXp,
              }
            : {}),
        });

        refreshProfile(true).catch(() => {});

        if (res.xpAwarded > 0) {
          toast(`🎉 Quest passed! +${res.xpAwarded} XP awarded!`, 'success');
        } else {
          toast('All quest checks passed!', 'success');
        }
      } else {
        toast('Some checks did not pass yet. Review the terminal output below.', 'error');
      }
    } catch (err: any) {
      toast(err?.message || 'Could not run Quest Checker.', 'error');
    } finally {
      setCheckingQuestId(null);
    }
  };

  return { checkingQuestId, questCheckOutputs, handleRunChecker };
}
