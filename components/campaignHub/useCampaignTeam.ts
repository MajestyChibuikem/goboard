import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { needsQualifier, type Campaign } from '../../shared/campaigns';
import type { CampaignQualifier } from '../../shared/campaignQualifiers';
import { checkTeam, teamStage, type CampaignPlayer, type CampaignTeam } from '../../shared/campaignTeams';
import { subscribeToMyCampaignTeam } from '../../services/firestoreService';
import { campaignTeamAction, type CampaignTeamRequest } from '../../services/xpClient';
import { useToast } from '../Toast';

interface MyTeam {
  qualifier: CampaignQualifier | null;
  player: CampaignPlayer | null;
  team: CampaignTeam | null;
  invitations: CampaignTeam[];
}

/** The signed-in student's team, invitations and team actions. Idle unless the campaign uses teams. */
export function useCampaignTeam(user: User | null, campaign: Campaign | null, now: number) {
  const { toast } = useToast();
  const [mine, setMine] = useState<MyTeam | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const campaignId = campaign?.teamMode === 'team' ? campaign.id : null;
  const hasQualifier = !!campaign && needsQualifier(campaign);

  useEffect(() => {
    setMine(null);
    setLoadFailed(false);
    if (!campaignId || !user) return;
    return subscribeToMyCampaignTeam({ id: campaignId, teamMode: 'team', hasQualifier }, user.uid, setMine, () => setLoadFailed(true));
  }, [campaignId, hasQualifier, user?.uid]);

  /** Runs one team action. Returns true when it worked. */
  const act = async (request: CampaignTeamRequest, done: string): Promise<boolean> => {
    setBusy(true);
    try {
      await campaignTeamAction(request);
      toast(done, 'success');
      return true;
    } catch (err: any) {
      toast(err?.message || 'That did not work. Please try again.', 'error');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const team = mine?.team ?? null;
  return {
    stage: campaign ? teamStage(campaign, now) : ('over' as const),
    mine,
    loadFailed,
    busy,
    act,
    /** Set once teams are locked and this student's team can enter. */
    readyTeam: campaign && team && teamStage(campaign, now) === 'locked' && !checkTeam(team.members, campaign) ? team : null,
  };
}
export type CampaignTeamState = ReturnType<typeof useCampaignTeam>;
