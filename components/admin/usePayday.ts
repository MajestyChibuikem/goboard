import { useEffect, useMemo, useState } from 'react';
import type { CampaignConfig, PayoutRecord } from '../../types';
import {
  subscribeToUsersWithGoCoins,
  markStudentAsPaid,
  subscribeToPayoutHistory,
} from '../../services/firestoreService';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../Toast';

// Moved out of AdminQueue.tsx unchanged; AdminQueue calls this hook so the state
// lives as long as the admin page does (switching tabs keeps drafts and filters).

/** Who has GoCoins to be paid, who qualifies, and recording payouts. */
export function usePayday(campaignConfig: CampaignConfig) {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [usersWithCoins, setUsersWithCoins] = useState<any[]>([]);
  const [payoutHistory, setPayoutHistory] = useState<PayoutRecord[]>([]);
  const [payingStudentUid, setPayingStudentUid] = useState<string | null>(null);
  const [confirmPayUid, setConfirmPayUid] = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeToUsersWithGoCoins(setUsersWithCoins);
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsub = subscribeToPayoutHistory(setPayoutHistory);
    return () => unsub();
  }, []);

  // Split users with GoCoins into Qualified vs Incomplete for Payday
  const { qualifiedPaydayUsers, incompletePaydayUsers, totalQualifiedNaira, totalQualifiedCoins } =
    useMemo(() => {
      const qualified: any[] = [];
      const incomplete: any[] = [];
      let nairaSum = 0;
      let coinSum = 0;

      for (const u of usersWithCoins) {
        const coins = u.goCoins || 0;
        if (coins <= 0) continue;

        const isVerified = u.verificationStatus === 'verified';
        const hasBank = Boolean(
          u.bankDetails?.bankName &&
            u.bankDetails?.accountNumber &&
            u.bankDetails?.accountName
        );

        const nairaEquivalent = Math.round(
          (coins / 500) * (campaignConfig.nairaPer500Coins || 500)
        );

        const enriched = {
          ...u,
          nairaEquivalent,
          isVerified,
          hasBank,
        };

        if (isVerified && hasBank) {
          qualified.push(enriched);
          nairaSum += nairaEquivalent;
          coinSum += coins;
        } else {
          incomplete.push(enriched);
        }
      }

      return {
        qualifiedPaydayUsers: qualified,
        incompletePaydayUsers: incomplete,
        totalQualifiedNaira: nairaSum,
        totalQualifiedCoins: coinSum,
      };
    }, [usersWithCoins, campaignConfig.nairaPer500Coins]);

  const handleMarkPaid = async (student: any) => {
    setPayingStudentUid(student.uid);
    try {
      await markStudentAsPaid(
        student.uid,
        profile!.uid,
        student.goCoins,
        student.nairaEquivalent,
        student.bankDetails,
        campaignConfig.seasonNumber || 1
      );
      toast(
        `💸 Marked ${student.displayName} as paid (₦${student.nairaEquivalent.toLocaleString()})!`,
        'success'
      );
      setConfirmPayUid(null);
    } catch (err: any) {
      console.error('Failed to mark student paid:', err);
      toast(err?.message || 'Failed to record payout.', 'error');
    } finally {
      setPayingStudentUid(null);
    }
  };

  const handleCopyRosterCsv = () => {
    if (qualifiedPaydayUsers.length === 0) return;
    const header =
      'Student Name,Email,GoCoins,Naira Amount,Bank Name,Account Number,Account Name';
    const rows = qualifiedPaydayUsers.map(
      (u) =>
        `"${u.displayName || 'Student'}","${u.email || ''}",${u.goCoins},${
          u.nairaEquivalent
        },"${u.bankDetails?.bankName || ''}","${
          u.bankDetails?.accountNumber || ''
        }","${u.bankDetails?.accountName || ''}"`
    );
    navigator.clipboard.writeText([header, ...rows].join('\n'));
    toast('Copied Qualified Payday Roster CSV to clipboard!', 'success');
  };

  return {
    usersWithCoins,
    payoutHistory,
    payingStudentUid,
    confirmPayUid,
    setConfirmPayUid,
    qualifiedPaydayUsers,
    incompletePaydayUsers,
    totalQualifiedNaira,
    totalQualifiedCoins,
    handleMarkPaid,
    handleCopyRosterCsv,
  };
}
export type PaydayState = ReturnType<typeof usePayday>;
