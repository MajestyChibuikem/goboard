import { useState } from 'react';
import type { User } from 'firebase/auth';
import { updateDisplayName } from '../../services/firestoreService';
import { useEscapeKey } from '../../utils/useEscapeKey';
import { useToast } from '../Toast';

// Moved out of UserProfile.tsx unchanged; UserProfile calls this hook, so the state
// lives as long as the profile page does.

/** The one-time display name change. */
export function useDisplayNameEdit(user: User | null) {
  const { toast } = useToast();
  const [showEditName, setShowEditName] = useState(false);
  const [newName, setNewName] = useState('');
  const [editingName, setEditingName] = useState(false);
  useEscapeKey(() => setShowEditName(false), showEditName);

  const handleSaveDisplayName = async () => {
    if (!newName.trim()) {
      toast('Display name cannot be empty', 'error');
      return;
    }
    if (!user) return;

    setEditingName(true);
    try {
      await updateDisplayName(user.uid, newName.trim());
      toast('Display name updated!', 'success');
      setShowEditName(false);
      setNewName('');
    } catch (err: any) {
      console.error('Failed to update display name:', err);
      toast(err.message || 'Failed to update display name', 'error');
    } finally {
      setEditingName(false);
    }
  };

  return {
    showEditName,
    setShowEditName,
    newName,
    setNewName,
    editingName,
    handleSaveDisplayName,
  };
}
export type DisplayNameEditState = ReturnType<typeof useDisplayNameEdit>;
