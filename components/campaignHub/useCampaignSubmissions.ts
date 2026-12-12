import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import type { CampaignSubmission } from '../../types';
import type { Campaign } from '../../shared/campaigns';
import { subscribeToCampaignSubmissions, toggleCampaignSubmissionVote } from '../../services/firestoreService';
import { useToast } from '../Toast';

const MODAL_ANIM_MS = 180;

// Moved out of CampaignHubModal.tsx unchanged.

/** The campaign's approved entries and winners, and voting on them. */
export function useCampaignSubmissions(user: User | null, campaign: Campaign | null, onRequireAuth: () => void) {
  const { toast } = useToast();
  // Campaign Submissions Showcase state
  const [submissions, setSubmissions] = useState<CampaignSubmission[]>([]);
  const [votingId, setVotingId] = useState<string | null>(null);

  // Start the Firestore listener after the open animation, so the snapshot work
  // doesn't compete with the first frames of the modal.
  useEffect(() => {
    let unsub: (() => void) | null = null;
    const timer = setTimeout(() => {
      if (!campaign) {
        setSubmissions([]);
        return;
      }
      unsub = subscribeToCampaignSubmissions(
        (items) => setSubmissions(items),
        'approved_or_winner',
        user?.uid,
        campaign.id
      );
    }, MODAL_ANIM_MS);
    return () => {
      clearTimeout(timer);
      unsub?.();
    };
  }, [user?.uid, campaign?.id]);

  const winners = submissions.filter((x) => x.status === 'winner');

  const handleVoteSubmission = async (submissionId: string) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    setVotingId(submissionId);
    try {
      await toggleCampaignSubmissionVote(submissionId, user.uid);
    } catch (err: any) {
      toast(err?.message || 'Failed to toggle vote', 'error');
    } finally {
      setVotingId(null);
    }
  };

  return { submissions, votingId, winners, handleVoteSubmission };
}
