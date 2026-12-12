import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import type { UserProfile as Profile } from '../../contexts/AuthContext';
import { updateDiscordProfile } from '../../services/firestoreService';
import { AESTHETIC_GRADIENT_PRESETS } from '../../constants';
import { useEscapeKey } from '../../utils/useEscapeKey';
import { useToast } from '../Toast';

// Moved out of UserProfile.tsx unchanged; UserProfile calls this hook, so the state
// lives as long as the profile page does.

/** The "Customize profile" window: banner, gradient studio, accent colour, bio. */
export function useProfileStyle(user: User | null, profile: Profile | null) {
  const { toast } = useToast();
  const [showCustomizeModal, setShowCustomizeModal] = useState(false);
  useEscapeKey(() => setShowCustomizeModal(false), showCustomizeModal);
  const [savingProfile, setSavingProfile] = useState(false);
  const [customForm, setCustomForm] = useState({
    bannerPreset: 'gradient-blue',
    bannerCustomGradient: null as string | null,
    accentColor: '#1e3a8a',
    bio: '',
    department: '',
    academicLevel: '',
  });

  // Custom Gradient Studio sub-state
  const [bannerTab, setBannerTab] = useState<'presets' | 'custom'>('presets');
  const [gradientType, setGradientType] = useState<'linear' | 'radial'>('linear');
  const [gradientDeg, setGradientDeg] = useState('135deg');
  const [gradientFrom, setGradientFrom] = useState('#4f46e5');
  const [gradientVia, setGradientVia] = useState('#ec4899');
  const [gradientTo, setGradientTo] = useState('#06b6d4');
  const [hasGradientVia, setHasGradientVia] = useState(true);

  const buildGradientString = (
    type: 'linear' | 'radial',
    deg: string,
    from: string,
    to: string,
    hasVia: boolean,
    via: string
  ) => {
    if (type === 'radial') {
      return hasVia
        ? `radial-gradient(circle at center, ${from} 0%, ${via} 50%, ${to} 100%)`
        : `radial-gradient(circle at center, ${from} 0%, ${to} 100%)`;
    }
    return hasVia
      ? `linear-gradient(${deg}, ${from} 0%, ${via} 50%, ${to} 100%)`
      : `linear-gradient(${deg}, ${from} 0%, ${to} 100%)`;
  };

  const handleUpdateCustomGradient = (updates: Partial<{
    type: 'linear' | 'radial';
    deg: string;
    from: string;
    to: string;
    hasVia: boolean;
    via: string;
  }>) => {
    const nextType = updates.type ?? gradientType;
    const nextDeg = updates.deg ?? gradientDeg;
    const nextFrom = updates.from ?? gradientFrom;
    const nextTo = updates.to ?? gradientTo;
    const nextHasVia = updates.hasVia ?? hasGradientVia;
    const nextVia = updates.via ?? gradientVia;

    if (updates.type !== undefined) setGradientType(updates.type);
    if (updates.deg !== undefined) setGradientDeg(updates.deg);
    if (updates.from !== undefined) setGradientFrom(updates.from);
    if (updates.to !== undefined) setGradientTo(updates.to);
    if (updates.hasVia !== undefined) setHasGradientVia(updates.hasVia);
    if (updates.via !== undefined) setGradientVia(updates.via);

    const grad = buildGradientString(nextType, nextDeg, nextFrom, nextTo, nextHasVia, nextVia);
    setCustomForm((prev) => ({
      ...prev,
      bannerPreset: 'custom',
      bannerCustomGradient: grad,
    }));
  };

  const handleRandomizeGradient = () => {
    const randomPreset =
      AESTHETIC_GRADIENT_PRESETS[
        Math.floor(Math.random() * AESTHETIC_GRADIENT_PRESETS.length)
      ];
    handleUpdateCustomGradient({
      type: 'linear',
      deg: randomPreset.deg,
      from: randomPreset.from,
      via: randomPreset.via,
      to: randomPreset.to,
      hasVia: Boolean(randomPreset.via),
    });
  };

  const handleApplyPalette = (p: (typeof AESTHETIC_GRADIENT_PRESETS)[0]) => {
    handleUpdateCustomGradient({
      type: 'linear',
      deg: p.deg,
      from: p.from,
      via: p.via,
      to: p.to,
      hasVia: Boolean(p.via),
    });
  };

  useEffect(() => {
    if (profile) {
      setCustomForm({
        bannerPreset: profile.bannerPreset || 'gradient-blue',
        bannerCustomGradient: profile.bannerCustomGradient || null,
        accentColor: profile.accentColor || '#1e3a8a',
        bio: profile.bio || '',
        department: profile.department || '',
        academicLevel: profile.academicLevel || '',
      });
      if (profile.bannerCustomGradient) {
        setBannerTab('custom');
      }
    }
  }, [profile]);

  const handleSaveCustomization = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setSavingProfile(true);
    try {
      await updateDiscordProfile(user.uid, {
        bannerPreset: customForm.bannerPreset,
        bannerCustomGradient: customForm.bannerCustomGradient,
        accentColor: customForm.accentColor,
        bio: customForm.bio.trim().slice(0, 160),
        department: customForm.department.trim(),
        academicLevel: customForm.academicLevel,
      });
      toast('Profile style updated!', 'success');
      setShowCustomizeModal(false);
    } catch (err) {
      console.error('Failed to save profile customization:', err);
      toast('Failed to save profile style.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  return {
    showCustomizeModal,
    setShowCustomizeModal,
    savingProfile,
    customForm,
    setCustomForm,
    bannerTab,
    setBannerTab,
    gradientType,
    gradientDeg,
    gradientFrom,
    gradientVia,
    gradientTo,
    hasGradientVia,
    buildGradientString,
    handleUpdateCustomGradient,
    handleRandomizeGradient,
    handleApplyPalette,
    handleSaveCustomization,
  };
}
export type ProfileStyleState = ReturnType<typeof useProfileStyle>;
