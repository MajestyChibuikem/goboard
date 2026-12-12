import { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import type { UserProfile as Profile } from '../../contexts/AuthContext';
import { uploadStudentIdCard, updateBankDetails } from '../../services/firestoreService';
import { useToast } from '../Toast';

// Moved out of UserProfile.tsx unchanged; UserProfile calls this hook, so the state
// lives as long as the profile page does.

/** The Wallet tab's student ID upload and bank details form. */
export function usePayoutDetails(user: User | null, profile: Profile | null) {
  const { toast } = useToast();
  const idCardInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingIdCard, setUploadingIdCard] = useState(false);
  const [savingBank, setSavingBank] = useState(false);
  const [bankForm, setBankForm] = useState({
    bankName: '',
    accountNumber: '',
    accountName: '',
  });

  useEffect(() => {
    if (profile?.bankDetails) {
      setBankForm({
        bankName: profile.bankDetails.bankName || '',
        accountNumber: profile.bankDetails.accountNumber || '',
        accountName: profile.bankDetails.accountName || '',
      });
    }
  }, [profile]);

  const handleIdCardUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !user) return;

    if (file.size > 5 * 1024 * 1024) {
      toast('Student ID image must be under 5MB.', 'error');
      return;
    }

    setUploadingIdCard(true);
    try {
      await uploadStudentIdCard(user.uid, file);
      toast('Student ID uploaded! Pending admin verification.', 'success');
    } catch (err) {
      console.error('Failed to upload Student ID:', err);
      toast('Failed to upload Student ID card. Try again.', 'error');
    } finally {
      setUploadingIdCard(false);
      if (event.target) event.target.value = '';
    }
  };

  const handleSaveBankDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const cleanAcct = bankForm.accountNumber.replace(/\D/g, '');
    if (!bankForm.bankName.trim() || cleanAcct.length < 10 || !bankForm.accountName.trim()) {
      toast('Please enter a valid bank name, 10-digit account number, and account name.', 'error');
      return;
    }

    setSavingBank(true);
    try {
      await updateBankDetails(user.uid, {
        bankName: bankForm.bankName.trim(),
        accountNumber: cleanAcct,
        accountName: bankForm.accountName.trim(),
      });
      toast('Bank payout details saved!', 'success');
    } catch (err) {
      console.error('Failed to save bank details:', err);
      toast('Failed to save bank details.', 'error');
    } finally {
      setSavingBank(false);
    }
  };

  return {
    idCardInputRef,
    uploadingIdCard,
    savingBank,
    bankForm,
    setBankForm,
    handleIdCardUpload,
    handleSaveBankDetails,
  };
}
export type PayoutDetailsState = ReturnType<typeof usePayoutDetails>;
