import React, { useState, useEffect } from 'react';
import { AnimatePresence } from 'framer-motion';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { subscribeToCampaignConfig, DEFAULT_CAMPAIGN_CONFIG } from '../services/firestoreService';
import { Project, CampaignConfig } from '../types';
import { ArrowLeft, GraduationCap } from 'lucide-react';
import { useMyProjects } from './profile/useMyProjects';
import { useGitHubConnection } from './profile/useGitHubConnection';
import { useProfileUploads } from './profile/useProfileUploads';
import { useDisplayNameEdit } from './profile/useDisplayNameEdit';
import { useProfileStyle } from './profile/useProfileStyle';
import { usePayoutDetails } from './profile/usePayoutDetails';
import { profileDisplay } from './profile/profileDisplay';
import { ProfileHeader } from './profile/ProfileHeader';
import { OverviewTab } from './profile/OverviewTab';
import { WalletTab } from './profile/WalletTab';
import { CustomizeProfileModal } from './profile/CustomizeProfileModal';
import { EditNameModal } from './profile/EditNameModal';

interface UserProfileProps {
  onBack: () => void;
  onProjectClick: (project: Project) => void;
}

export const UserProfile: React.FC<UserProfileProps> = ({ onBack, onProjectClick }) => {
  const {
    user,
    profile,
    loading: authLoading,
    refreshProfile,
  } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [activeTab, setActiveTab] = useState<'overview' | 'wallet'>(() =>
    searchParams.get('tab') === 'wallet' ? 'wallet' : 'overview'
  );
  const [campaignConfig, setCampaignConfig] = useState<CampaignConfig>(DEFAULT_CAMPAIGN_CONFIG);

  const projects = useMyProjects(user);
  const gh = useGitHubConnection(user, projects.setContributedProjects);
  const uploads = useProfileUploads(user);
  const nameEdit = useDisplayNameEdit(user);
  const style = useProfileStyle(user, profile);
  const payout = usePayoutDetails(user, profile);
  const { avatarInputRef, bannerInputRef, handleAvatarChange, handleBannerFileChange } = uploads;
  const { idCardInputRef, handleIdCardUpload } = payout;
  const { showCustomizeModal } = style;
  const { showEditName } = nameEdit;

  // Always fetch latest authoritative profile & XP on mount
  useEffect(() => {
    if (user) {
      refreshProfile(true).catch(() => {});
    }
  }, [user]);

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam === 'wallet') {
      setActiveTab('wallet');
    } else if (tabParam === 'overview') {
      setActiveTab('overview');
    }
  }, [searchParams]);

  const handleTabChange = (tab: 'overview' | 'wallet') => {
    setActiveTab(tab);
    if (tab === 'wallet') {
      setSearchParams({ tab: 'wallet' }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  };

  useEffect(() => {
    const unsub = subscribeToCampaignConfig(setCampaignConfig);
    return () => unsub();
  }, []);

  if (authLoading) {
    return (
      <div className="max-w-4xl mx-auto py-24 flex flex-col items-center justify-center gap-3">
        <div className="w-8 h-8 border-3 border-gouni-primary dark:border-blue-400 border-t-transparent dark:border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-neutral-500 font-medium">Loading profile...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto py-24 text-center space-y-4">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-400">
          <GraduationCap className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-neutral-900 dark:text-white">Sign in to view your profile</h2>
        <p className="text-sm text-neutral-500">
          Sign in to track your submissions, manage your wallet, view your rank, and connect your GitHub profile.
        </p>
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-neutral-700 dark:text-neutral-200 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-xl transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Projects
        </button>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="max-w-4xl mx-auto py-24 flex flex-col items-center justify-center gap-3">
        <div className="w-8 h-8 border-3 border-gouni-primary dark:border-blue-400 border-t-transparent dark:border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-neutral-500 font-medium">Setting up your student profile...</p>
      </div>
    );
  }

  const view = profileDisplay(profile, campaignConfig);

  return (
    <div className="animate-fade-up max-w-4xl mx-auto">
      {/* Hidden file inputs */}
      <input
        ref={avatarInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleAvatarChange}
      />
      <input
        ref={bannerInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleBannerFileChange}
      />
      <input
        ref={idCardInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleIdCardUpload}
      />

      {/* Back navigation */}
      <button
        onClick={onBack}
        className="flex items-center gap-1.5 text-[13px] font-medium text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to projects
      </button>

      {/* ═══════════════════════════════════════════════════════
          DISCORD-INSPIRED PROFILE CARD
      ═══════════════════════════════════════════════════════ */}
      <ProfileHeader view={view} uploads={uploads} nameEdit={nameEdit} style={style} profile={profile} user={user} activeTab={activeTab} handleTabChange={handleTabChange} />

      {/* ═══════════════════════════════════════════════════════
          TAB 1: OVERVIEW & PROJECTS
      ═══════════════════════════════════════════════════════ */}
      <AnimatePresence mode="wait">
        {activeTab === 'overview' && <OverviewTab key="tab-overview" view={view} projects={projects} gh={gh} profile={profile} onProjectClick={onProjectClick} />}

      {/* ═══════════════════════════════════════════════════════
          TAB 2: GOCOINS WALLET & PAYDAY READINESS CHECKLIST
      ═══════════════════════════════════════════════════════ */}
      {activeTab === 'wallet' && <WalletTab key="tab-wallet" view={view} payout={payout} profile={profile} campaignConfig={campaignConfig} />}
      </AnimatePresence>

      {/* ═══════════════════════════════════════════════════════
          MODAL: CUSTOMIZE DISCORD PROFILE
      ═══════════════════════════════════════════════════════ */}
      <AnimatePresence>
        {showCustomizeModal && (
          <CustomizeProfileModal view={view} uploads={uploads} style={style} profile={profile} />
      )}
      </AnimatePresence>

      {/* Edit display name modal */}
      <AnimatePresence>
        {showEditName && (
          <EditNameModal nameEdit={nameEdit} />
        )}
      </AnimatePresence>
    </div>
  );
};
