import { useEffect, useState } from 'react';
import type { CampaignConfig } from '../../types';
import {
  subscribeToCampaignConfig,
  updateCampaignConfig,
  DEFAULT_CAMPAIGN_CONFIG,
} from '../../services/firestoreService';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../Toast';

// Moved out of AdminQueue.tsx unchanged; AdminQueue calls this hook so the state
// lives as long as the admin page does (switching tabs keeps drafts and filters).

/** An ISO date as the value a datetime-local input expects, in local time. */
export const isoToDatetimeLocal = (iso: string) => {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  const tzOffset = dt.getTimezoneOffset() * 60000;
  return new Date(dt.getTime() - tzOffset).toISOString().slice(0, 16);
};

/** The live campaign settings (exchange rate, reward, payday) and their edit form. */
export function useCampaignSettings() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [campaignConfig, setCampaignConfig] = useState<CampaignConfig>(
    DEFAULT_CAMPAIGN_CONFIG
  );
  const [savingConfig, setSavingConfig] = useState(false);

  // Editable Campaign Config form state
  const [isConfigDirty, setIsConfigDirty] = useState(false);
  const [editTitle, setEditTitle] = useState(DEFAULT_CAMPAIGN_CONFIG.title);
  const [editDescription, setEditDescription] = useState(
    DEFAULT_CAMPAIGN_CONFIG.description
  );
  const [editNairaRate, setEditNairaRate] = useState(
    String(DEFAULT_CAMPAIGN_CONFIG.nairaPer500Coins)
  );
  const [editRewardPerPaper, setEditRewardPerPaper] = useState(
    String(DEFAULT_CAMPAIGN_CONFIG.rewardPerPaper)
  );
  const [editPaydayDate, setEditPaydayDate] = useState(() =>
    isoToDatetimeLocal(DEFAULT_CAMPAIGN_CONFIG.paydayDate)
  );
  const [editIsActive, setEditIsActive] = useState(true);

  useEffect(() => {
    const unsub = subscribeToCampaignConfig((cfg) => {
      setCampaignConfig(cfg);
      if (!isConfigDirty) {
        setEditTitle(cfg.title);
        setEditDescription(cfg.description);
        setEditNairaRate(String(cfg.nairaPer500Coins));
        setEditRewardPerPaper(String(cfg.rewardPerPaper));
        setEditIsActive(cfg.isActive);
        if (cfg.paydayDate) {
          const formatted = isoToDatetimeLocal(cfg.paydayDate);
          if (formatted) setEditPaydayDate(formatted);
        }
      }
    });
    return () => unsub();
  }, [isConfigDirty]);

  const handleSaveCampaignConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedRate = Number(editNairaRate);
    const parsedReward = Number(editRewardPerPaper);
    if (Number.isNaN(parsedRate) || parsedRate <= 0) {
      toast('Please enter a valid Naira exchange rate.', 'error');
      return;
    }
    if (Number.isNaN(parsedReward) || parsedReward <= 0) {
      toast('Please enter a valid GoCoins reward per paper.', 'error');
      return;
    }

    const parsedPayday = editPaydayDate ? new Date(editPaydayDate) : null;
    if (parsedPayday && Number.isNaN(parsedPayday.getTime())) {
      toast('Please enter a valid Payday date and time.', 'error');
      return;
    }

    setSavingConfig(true);
    try {
      const paydayIso = parsedPayday
        ? parsedPayday.toISOString()
        : campaignConfig.paydayDate;

      const updates = {
        title: editTitle.trim() || DEFAULT_CAMPAIGN_CONFIG.title,
        description:
          editDescription.trim() || DEFAULT_CAMPAIGN_CONFIG.description,
        nairaPer500Coins: parsedRate,
        rewardPerPaper: parsedReward,
        paydayDate: paydayIso,
        isActive: editIsActive,
      };

      await updateCampaignConfig(updates, profile!.uid);
      setCampaignConfig((prev) => ({ ...prev, ...updates }));
      setIsConfigDirty(false);
      toast('Campaign settings & Payday countdown updated!', 'success');
    } catch (err) {
      console.error('Failed to update campaign config:', err);
      toast('Failed to save campaign settings.', 'error');
    } finally {
      setSavingConfig(false);
    }
  };

  return {
    campaignConfig,
    isConfigDirty,
    setIsConfigDirty,
    editTitle,
    setEditTitle,
    editDescription,
    setEditDescription,
    editNairaRate,
    setEditNairaRate,
    editRewardPerPaper,
    setEditRewardPerPaper,
    editPaydayDate,
    setEditPaydayDate,
    editIsActive,
    setEditIsActive,
    savingConfig,
    handleSaveCampaignConfig,
  };
}
export type CampaignSettingsState = ReturnType<typeof useCampaignSettings>;
