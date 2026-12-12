import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import type { Project } from '../../types';
import { getUserContributedProjects } from '../../services/firestoreService';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../Toast';

// Moved out of UserProfile.tsx unchanged; UserProfile calls this hook, so the state
// lives as long as the profile page does.

/** Connecting, syncing and disconnecting GitHub, and pinning repos. */
export function useGitHubConnection(
  user: User | null,
  setContributedProjects: (projects: Project[]) => void
) {
  const {
    redirectError,
    clearRedirectError,
    connectGitHubWithOAuth,
    connectGitHubByUsername,
    syncGitHubProfile,
    disconnectGitHub,
    togglePinnedRepo,
  } = useAuth();
  const { toast } = useToast();
  // GitHub connection & sync state
  const [connectingGitHub, setConnectingGitHub] = useState(false);
  const [syncingGitHub, setSyncingGitHub] = useState(false);
  const [showUsernameConnect, setShowUsernameConnect] = useState(false);
  const [githubUsernameInput, setGithubUsernameInput] = useState('');

  // Handle errors returning from OAuth redirects (e.g. if GitHub provider is disabled in Firebase)
  useEffect(() => {
    if (redirectError) {
      if (
        redirectError.includes('operation-not-allowed') ||
        redirectError.includes('configuration-not-found') ||
        redirectError.includes('provider')
      ) {
        toast(
          'GitHub OAuth is not yet enabled in Firebase Console. Enter your GitHub username below to connect!',
          'info'
        );
      } else {
        toast(`GitHub redirect note: ${redirectError}`, 'info');
      }
      setShowUsernameConnect(true);
      clearRedirectError();
    }
  }, [redirectError]);

  const handleConnectGitHubOAuth = async () => {
    setConnectingGitHub(true);
    try {
      const res = await connectGitHubWithOAuth();
      if (res?.profile) {
        toast(
          res.xpAwarded > 0
            ? `Connected @${res.profile.displayUsername} & earned +${res.xpAwarded} Active Coding XP!`
            : `Connected GitHub account @${res.profile.displayUsername}!`,
          'success'
        );
        if (user) {
          getUserContributedProjects(user.uid).then(setContributedProjects).catch(() => {});
        }
      }
    } catch (err: any) {
      console.error('GitHub OAuth connection error:', err);
      if (err?.code === 'auth/redirect-cancelled-by-user') {
        // User cancelled, no error toast
      } else if (
        err?.code === 'auth/operation-not-allowed' ||
        err?.code === 'auth/unauthorized-domain'
      ) {
        setShowUsernameConnect(true);
        toast(
          'GitHub OAuth is not configured in Firebase Console. Enter your username below to connect!',
          'info'
        );
      } else if (err?.code === 'auth/credential-already-in-use') {
        toast('This GitHub account is already linked to another GoBoard profile.', 'error');
      } else {
        toast(err?.message || 'Could not connect GitHub via OAuth. Try connecting by username.', 'error');
        setShowUsernameConnect(true);
      }
    } finally {
      setConnectingGitHub(false);
    }
  };

  const handleConnectGitHubUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!githubUsernameInput.trim()) return;
    setConnectingGitHub(true);
    try {
      const { profile: ghProfile, xpAwarded } = await connectGitHubByUsername(githubUsernameInput);
      setShowUsernameConnect(false);
      setGithubUsernameInput('');
      toast(
        xpAwarded > 0
          ? `Connected @${ghProfile.displayUsername} & earned +${xpAwarded} Active Coding XP!`
          : `Connected GitHub @${ghProfile.displayUsername}!`,
        'success'
      );
      if (user) {
        getUserContributedProjects(user.uid).then(setContributedProjects).catch(() => {});
      }
    } catch (err: any) {
      console.error('GitHub username connection error:', err);
      toast(err?.message || 'Failed to find that GitHub username.', 'error');
    } finally {
      setConnectingGitHub(false);
    }
  };

  const handleSyncGitHub = async () => {
    setSyncingGitHub(true);
    try {
      const res = await syncGitHubProfile();
      if (res) {
        toast(
          res.xpAwarded > 0
            ? `GitHub activity synced! +${res.xpAwarded} XP for active coding!`
            : 'GitHub activity & repositories synced!',
          'success'
        );
        if (user) {
          getUserContributedProjects(user.uid).then(setContributedProjects).catch(() => {});
        }
      }
    } catch (err: any) {
      console.error('Failed to sync GitHub activity:', err);
      toast(err?.message || 'Failed to sync GitHub activity.', 'error');
    } finally {
      setSyncingGitHub(false);
    }
  };

  const handleDisconnectGitHub = async () => {
    try {
      await disconnectGitHub();
      toast('GitHub account disconnected.', 'info');
    } catch (err) {
      console.error('Failed to disconnect GitHub:', err);
      toast('Failed to disconnect GitHub account.', 'error');
    }
  };

  const handleTogglePin = async (repoName: string) => {
    try {
      await togglePinnedRepo(repoName);
      toast(`Updated pinned repositories`, 'info');
    } catch (err: any) {
      console.error('Failed to toggle pin:', err);
      toast('Failed to update pinned status.', 'error');
    }
  };

  return {
    connectingGitHub,
    syncingGitHub,
    showUsernameConnect,
    setShowUsernameConnect,
    githubUsernameInput,
    setGithubUsernameInput,
    handleConnectGitHubOAuth,
    handleConnectGitHubUsername,
    handleSyncGitHub,
    handleDisconnectGitHub,
    handleTogglePin,
  };
}
export type GitHubConnectionState = ReturnType<typeof useGitHubConnection>;
