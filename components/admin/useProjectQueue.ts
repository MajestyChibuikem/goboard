import { useEffect, useState } from 'react';
import type { Project } from '../../types';
import { getRejectionPreset } from '../../shared/rejectionReasons';
import {
  subscribeToPendingProjects,
  approveProject,
  rejectProject,
  deleteProject,
  resetDatabase,
} from '../../services/firestoreService';
import { useAuth } from '../../contexts/AuthContext';
import { useEscapeKey } from '../../utils/useEscapeKey';
import { useToast } from '../Toast';
import { friendlyLoadError } from '../../services/dataErrors';

// Moved out of AdminQueue.tsx unchanged; AdminQueue calls this hook so the state
// lives as long as the admin page does (switching tabs keeps drafts and filters).

/** Projects waiting for review: approve, reject with a reason, or delete. */
export function useProjectQueue() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [pendingProjects, setPendingProjects] = useState<Project[]>([]);
  const [processing, setProcessing] = useState<string | null>(null);
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectCode, setRejectCode] = useState<string | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  useEscapeKey(() => setShowResetConfirm(false), showResetConfirm);
  // 'offline': Firestore answered from its (empty) cache because there's no
  // connection, so an empty queue doesn't mean "all caught up".
  const [queueStatus, setQueueStatus] = useState<'loading' | 'ready' | 'offline' | 'error'>('loading');
  const [queueError, setQueueError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setQueueStatus('loading');
    setQueueError(null);
    const unsub = subscribeToPendingProjects(
      (projects, { fromCache }) => {
        // The listener carries on and fills the queue in when the connection returns.
        if (fromCache && projects.length === 0) {
          setQueueStatus('offline');
          return;
        }
        setPendingProjects(projects);
        setQueueStatus('ready');
      },
      (err) => {
        setQueueError(friendlyLoadError(err));
        setQueueStatus('error');
      }
    );
    return () => unsub();
  }, [attempt]);

  const retryQueue = () => setAttempt((n) => n + 1);

  const handleApprove = async (project: Project) => {
    setProcessing(project.id);
    try {
      await approveProject(project.id);
      toast('Project approved!', 'success');
    } catch (err) {
      console.error('Failed to approve:', err);
      toast('Failed to approve project.', 'error');
    } finally {
      setProcessing(null);
    }
  };

  const handleReject = async (projectId: string) => {
    const preset = getRejectionPreset(rejectCode);
    const note = rejectReason.trim();
    const fullReason = [preset?.message, note].filter(Boolean).join(' ');
    if (!fullReason) {
      toast('Pick a reason or write a note so the student knows what to fix.', 'error');
      return;
    }
    setProcessing(projectId);
    try {
      await rejectProject(projectId, fullReason, rejectCode || 'other');
      toast('Project rejected. The author has been told why.', 'info');
      setRejectId(null);
      setRejectReason('');
      setRejectCode(null);
    } catch (err) {
      console.error('Failed to reject:', err);
      toast('Failed to reject project.', 'error');
    } finally {
      setProcessing(null);
    }
  };

  const handleDelete = async (projectId: string) => {
    if (!confirm('Permanently delete this project? This cannot be undone.'))
      return;
    setProcessing(projectId);
    try {
      await deleteProject(projectId, profile!.uid);
      toast('Project deleted.', 'success');
    } catch (err) {
      console.error('Failed to delete:', err);
      toast('Failed to delete project.', 'error');
    } finally {
      setProcessing(null);
    }
  };

  const handleResetDatabase = async () => {
    if (!import.meta.env.DEV) return; // never on the live site
    setProcessing('reset');
    try {
      await resetDatabase();
      toast(
        'Database reset complete. All projects, votes, and comments cleared.',
        'success'
      );
      setShowResetConfirm(false);
      setPendingProjects([]);
    } catch (err) {
      console.error('Reset failed:', err);
      toast('Failed to reset database.', 'error');
    } finally {
      setProcessing(null);
    }
  };

  return {
    pendingProjects,
    queueStatus,
    queueError,
    retryQueue,
    processing,
    rejectId,
    setRejectId,
    rejectReason,
    setRejectReason,
    rejectCode,
    setRejectCode,
    showResetConfirm,
    setShowResetConfirm,
    handleApprove,
    handleReject,
    handleDelete,
    handleResetDatabase,
  };
}
export type ProjectQueueState = ReturnType<typeof useProjectQueue>;
