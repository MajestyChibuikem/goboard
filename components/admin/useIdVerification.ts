import { useEffect, useState } from 'react';
import {
  subscribeToPendingVerifications,
  updateStudentVerification,
} from '../../services/firestoreService';
import { useToast } from '../Toast';

// Moved out of AdminQueue.tsx unchanged; AdminQueue calls this hook so the state
// lives as long as the admin page does (switching tabs keeps drafts and filters).

/** Student ID cards waiting to be checked. */
export function useIdVerification() {
  const { toast } = useToast();
  const [pendingVerifications, setPendingVerifications] = useState<any[]>([]);
  const [verifyProcessingUid, setVerifyProcessingUid] = useState<string | null>(
    null
  );
  const [verifyRejectUid, setVerifyRejectUid] = useState<string | null>(null);
  const [verifyRejectReason, setVerifyRejectReason] = useState('');

  useEffect(() => {
    const unsub = subscribeToPendingVerifications(setPendingVerifications);
    return () => unsub();
  }, []);

  const handleVerifyStudent = async (uid: string, name: string) => {
    setVerifyProcessingUid(uid);
    try {
      await updateStudentVerification(uid, 'verified');
      toast(`✅ Verified ${name}'s Student ID!`, 'success');
    } catch (err) {
      console.error('Failed to verify student ID:', err);
      toast('Failed to verify student ID.', 'error');
    } finally {
      setVerifyProcessingUid(null);
    }
  };

  const handleRejectStudentId = async (uid: string, name: string) => {
    setVerifyProcessingUid(uid);
    try {
      await updateStudentVerification(
        uid,
        'rejected',
        verifyRejectReason.trim() ||
          'Please upload a clearer photo of your GoUni Student ID card.'
      );
      toast(`Rejected ${name}'s ID card verification.`, 'info');
    } catch (err) {
      console.error('Failed to reject student ID:', err);
      toast('Failed to reject student ID.', 'error');
    } finally {
      setVerifyProcessingUid(null);
      setVerifyRejectUid(null);
      setVerifyRejectReason('');
    }
  };

  return {
    pendingVerifications,
    verifyProcessingUid,
    verifyRejectUid,
    setVerifyRejectUid,
    verifyRejectReason,
    setVerifyRejectReason,
    handleVerifyStudent,
    handleRejectStudentId,
  };
}
export type IdVerificationState = ReturnType<typeof useIdVerification>;
