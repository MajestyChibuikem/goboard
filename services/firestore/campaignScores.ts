import { onSnapshot, query, where } from 'firebase/firestore';
import { scoreFromData, type EntryScore } from '../../shared/campaignScores';
import { campaignScoresCol } from './shared';

/** Every judge's scores for a campaign. Admins only; saved with scoreEntry in services/xpClient.ts. */
export function subscribeToCampaignScores(
  campaignId: string,
  callback: (scores: EntryScore[]) => void,
  onError?: (err: unknown) => void
) {
  return onSnapshot(
    query(campaignScoresCol, where('campaignId', '==', campaignId)),
    (snap) => callback(snap.docs.map((d) => scoreFromData(d.data()))),
    (err) => {
      console.warn('campaign scores listener failed:', err);
      onError?.(err);
    }
  );
}
