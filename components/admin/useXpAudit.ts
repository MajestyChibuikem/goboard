import { useEffect, useState } from 'react';
import {
  fetchAdminXpHistoryAudit,
  adminReconcileUserXp,
  adminReconcileAllUsersXp,
  AdminUserXpAudit,
  AdminXpHistoryEvent,
} from '../../services/xpClient';
import { useToast } from '../Toast';
import type { AdminTab } from './adminTabs';

// Moved out of AdminQueue.tsx unchanged; AdminQueue calls this hook so the state
// lives as long as the admin page does (switching tabs keeps drafts and filters).

/** XP history and audit: loaded the first time its tab opens. */
export function useXpAudit(activeTab: AdminTab) {
  const { toast } = useToast();
  const [xpAuditUsers, setXpAuditUsers] = useState<AdminUserXpAudit[]>([]);
  const [xpHistoryEvents, setXpHistoryEvents] = useState<AdminXpHistoryEvent[]>([]);
  const [xpHistoryLoading, setXpHistoryLoading] = useState(false);
  // The audit reads every user, project and writing, so it only runs once the XP
  // History tab is opened (then on Refresh or after a reconcile), not on every visit.
  const [xpAuditLoaded, setXpAuditLoaded] = useState(false);
  const [xpViewMode, setXpViewMode] = useState<'feed' | 'users'>('feed');
  const [xpSearch, setXpSearch] = useState('');
  const [xpCategoryFilter, setXpCategoryFilter] = useState<string>('ALL');
  const [xpSelectedUserUid, setXpSelectedUserUid] = useState<string | null>(null);
  const [reconcilingUid, setReconcilingUid] = useState<string | null>(null);
  const [reconcilingAll, setReconcilingAll] = useState(false);

  const loadXpAuditData = async () => {
    setXpHistoryLoading(true);
    try {
      const { users, allEvents } = await fetchAdminXpHistoryAudit();
      setXpAuditUsers(users);
      setXpHistoryEvents(allEvents);
      setXpAuditLoaded(true);
    } catch (err) {
      console.error('Failed to load XP history audit:', err);
    } finally {
      setXpHistoryLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'xp-history' && !xpAuditLoaded && !xpHistoryLoading) {
      loadXpAuditData();
    }
  }, [activeTab]);

  const handleAdminReconcileSingleUser = async (audit: AdminUserXpAudit) => {
    setReconcilingUid(audit.uid);
    try {
      const added = await adminReconcileUserXp(audit);
      toast(
        added > 0
          ? `⚡ Credited +${added} XP and synced ledger history for ${audit.displayName}!`
          : `Synced XP ledger history for ${audit.displayName}.`,
        'success'
      );
      await loadXpAuditData();
    } catch (err: any) {
      toast(err?.message || 'Failed to reconcile user XP', 'error');
    } finally {
      setReconcilingUid(null);
    }
  };

  const handleAdminReconcileAllUsers = async () => {
    setReconcilingAll(true);
    try {
      const { usersUpdated, totalXpCredited } = await adminReconcileAllUsersXp(xpAuditUsers);
      toast(
        usersUpdated > 0
          ? `⚡ Reconciled ${usersUpdated} student${usersUpdated !== 1 ? 's' : ''} (+${totalXpCredited} XP total)!`
          : 'All students are already up to date!',
        'success'
      );
      await loadXpAuditData();
    } catch (err: any) {
      toast(err?.message || 'Failed to reconcile all users XP', 'error');
    } finally {
      setReconcilingAll(false);
    }
  };

  return {
    xpAuditUsers,
    xpHistoryEvents,
    xpHistoryLoading,
    xpAuditLoaded,
    xpViewMode,
    setXpViewMode,
    xpSearch,
    setXpSearch,
    xpCategoryFilter,
    setXpCategoryFilter,
    xpSelectedUserUid,
    setXpSelectedUserUid,
    reconcilingUid,
    reconcilingAll,
    loadXpAuditData,
    handleAdminReconcileSingleUser,
    handleAdminReconcileAllUsers,
  };
}
export type XpAuditState = ReturnType<typeof useXpAudit>;
