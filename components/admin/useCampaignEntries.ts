import { useEffect, useState } from 'react';
import type { CampaignSubmission } from '../../types';
import {
  subscribeToCampaignSubmissions,
  approveCampaignSubmission,
  rejectCampaignSubmission,
  markCampaignSubmissionWinner,
} from '../../services/firestoreService';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../Toast';

// Moved out of AdminQueue.tsx unchanged; AdminQueue calls this hook so the state
// lives as long as the admin page does (switching tabs keeps drafts and filters).

/** Design campaign entries: approve, reject and crown a winner. */
export function useCampaignEntries() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [campaignSubmissions, setCampaignSubmissions] = useState<CampaignSubmission[]>([]);
  const [campaignProcessingId, setCampaignProcessingId] = useState<string | null>(null);
  const [campaignRejectId, setCampaignRejectId] = useState<string | null>(null);
  const [campaignRejectReason, setCampaignRejectReason] = useState('');
  // Which campaign's entries to list (follows the editor's selection; null = all).
  const [entriesCampaignId, setEntriesCampaignId] = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeToCampaignSubmissions(setCampaignSubmissions, 'all');
    return () => unsub();
  }, []);

  const handleApproveCampaignSub = async (submissionId: string) => {
    if (!profile) return;
    setCampaignProcessingId(submissionId);
    try {
      await approveCampaignSubmission(submissionId, profile.uid);
      toast('Campaign submission approved! (+50 XP awarded)', 'success');
    } catch (err: any) {
      toast(err?.message || 'Failed to approve submission', 'error');
    } finally {
      setCampaignProcessingId(null);
    }
  };

  const handleRejectCampaignSub = async (submissionId: string) => {
    if (!profile) return;
    setCampaignProcessingId(submissionId);
    try {
      await rejectCampaignSubmission(submissionId, profile.uid, campaignRejectReason);
      toast('Campaign submission rejected.', 'success');
      setCampaignRejectId(null);
      setCampaignRejectReason('');
    } catch (err: any) {
      toast(err?.message || 'Failed to reject submission', 'error');
    } finally {
      setCampaignProcessingId(null);
    }
  };

  const handleCrownCampaignWinner = async (submissionId: string) => {
    if (!profile) return;
    setCampaignProcessingId(submissionId);
    try {
      await markCampaignSubmissionWinner(submissionId, profile.uid);
      toast('🏆 Crowned as GoUni Prayer Book Redesign Winner!', 'success');
    } catch (err: any) {
      toast(err?.message || 'Failed to mark winner', 'error');
    } finally {
      setCampaignProcessingId(null);
    }
  };

  const visibleCampaignSubmissions = entriesCampaignId
    ? campaignSubmissions.filter((s) => s.campaignId === entriesCampaignId)
    : campaignSubmissions;

  const pendingCampaignCount = campaignSubmissions.filter(
    (s) => s.status === 'pending'
  ).length;

  return {
    campaignSubmissions,
    campaignProcessingId,
    campaignRejectId,
    setCampaignRejectId,
    campaignRejectReason,
    setCampaignRejectReason,
    entriesCampaignId,
    setEntriesCampaignId,
    visibleCampaignSubmissions,
    pendingCampaignCount,
    handleApproveCampaignSub,
    handleRejectCampaignSub,
    handleCrownCampaignWinner,
  };
}
export type CampaignEntriesState = ReturnType<typeof useCampaignEntries>;
