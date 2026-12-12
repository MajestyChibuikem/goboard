import { useEffect, useState } from 'react';
import type { Writing } from '../../types';
import {
  subscribeToPendingWritings,
  approveWriting,
  rejectWriting,
  deleteWriting,
} from '../../services/firestoreService';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../Toast';

// Moved out of AdminQueue.tsx unchanged; AdminQueue calls this hook so the state
// lives as long as the admin page does (switching tabs keeps drafts and filters).

/** Lit Club writings waiting for review. */
export function useWritingQueue() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [pendingWritings, setPendingWritings] = useState<Writing[]>([]);
  const [litProcessing, setLitProcessing] = useState<string | null>(null);
  const [litRejectId, setLitRejectId] = useState<string | null>(null);
  const [litRejectReason, setLitRejectReason] = useState('');

  useEffect(() => {
    const unsub = subscribeToPendingWritings(setPendingWritings);
    return () => unsub();
  }, []);

  const handleApproveWriting = async (writing: Writing) => {
    setLitProcessing(writing.id);
    try {
      await approveWriting(writing.id);
      toast('Writing approved!', 'success');
    } catch (err) {
      console.error('Failed to approve writing:', err);
      toast('Failed to approve writing.', 'error');
    } finally {
      setLitProcessing(null);
    }
  };

  const handleRejectWriting = async (writingId: string) => {
    setLitProcessing(writingId);
    try {
      await rejectWriting(writingId, litRejectReason);
      toast('Writing rejected.', 'info');
    } catch (err) {
      console.error('Failed to reject writing:', err);
      toast('Failed to reject writing.', 'error');
    } finally {
      setLitProcessing(null);
      setLitRejectId(null);
      setLitRejectReason('');
    }
  };

  const handleDeleteWriting = async (writingId: string) => {
    if (!confirm('Permanently delete this writing? This cannot be undone.'))
      return;
    setLitProcessing(writingId);
    try {
      await deleteWriting(writingId, profile!.uid);
      toast('Writing deleted.', 'success');
    } catch (err) {
      console.error('Failed to delete writing:', err);
      toast('Failed to delete writing.', 'error');
    } finally {
      setLitProcessing(null);
    }
  };

  return {
    pendingWritings,
    litProcessing,
    litRejectId,
    setLitRejectId,
    litRejectReason,
    setLitRejectReason,
    handleApproveWriting,
    handleRejectWriting,
    handleDeleteWriting,
  };
}
export type WritingQueueState = ReturnType<typeof useWritingQueue>;
