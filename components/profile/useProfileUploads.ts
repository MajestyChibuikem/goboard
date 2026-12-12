import { useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { updateDiscordProfile, uploadUserBanner } from '../../services/firestoreService';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../Toast';

// Moved out of UserProfile.tsx unchanged; UserProfile calls this hook, so the state
// lives as long as the profile page does.

/** Changing the profile photo and the banner image. */
export function useProfileUploads(user: User | null) {
  const { updateProfilePhoto } = useAuth();
  const { toast } = useToast();
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const bannerInputRef = useRef<HTMLInputElement | null>(null);

  const handleAvatarChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploadError(null);
    if (file.size > 5 * 1024 * 1024) {
      setUploadError('Please choose an image smaller than 5MB.');
      return;
    }

    setUploadingAvatar(true);
    try {
      await updateProfilePhoto(file);
      toast('Avatar updated!', 'success');
    } catch (err) {
      setUploadError('Failed to upload profile photo. Please try again.');
      console.error(err);
    } finally {
      setUploadingAvatar(false);
      if (event.target) event.target.value = '';
    }
  };

  const handleBannerFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !user) return;

    if (file.size > 5 * 1024 * 1024) {
      toast('Banner image must be smaller than 5MB.', 'error');
      return;
    }

    setUploadingBanner(true);
    try {
      await uploadUserBanner(user.uid, file);
      toast('Custom profile banner uploaded!', 'success');
    } catch (err) {
      console.error(err);
      toast('Failed to upload banner image.', 'error');
    } finally {
      setUploadingBanner(false);
      if (event.target) event.target.value = '';
    }
  };

  const handleRemoveCustomBanner = async () => {
    if (!user) return;
    try {
      await updateDiscordProfile(user.uid, { bannerUrl: null });
      toast('Reverted to preset banner.', 'info');
    } catch (err) {
      console.error(err);
      toast('Failed to remove custom banner.', 'error');
    }
  };

  return {
    uploadingAvatar,
    uploadingBanner,
    uploadError,
    setUploadError,
    avatarInputRef,
    bannerInputRef,
    handleAvatarChange,
    handleBannerFileChange,
    handleRemoveCustomBanner,
  };
}
export type ProfileUploadsState = ReturnType<typeof useProfileUploads>;
