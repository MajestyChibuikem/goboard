import { mergeTechStack } from '../../shared/techStack';
import {
  doc,
  updateDoc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
  limit,
} from 'firebase/firestore';
import { auth } from '../firebase';
import { db } from '../firestoreDb';
import { reportXpEvent } from '../xpClient';
import {
  Project,
  GitHubProfileData,
  ProjectGitHubMeta,
  ProjectContributor,
} from '../../types';
import { cleanOldFirebaseUrl, getRank } from '../utils';
import { fetchGitHubRepoMetadata, parseGitHubRepoUrl } from '../githubService';
import { createNotification } from './notifications';
import { projectFromDoc, projectsCol, usersCol } from './shared';

// ─── GitHub Integration, Open-Source Collaboration & Activity Tracking ───

export async function saveUserGitHubProfile(
  userId: string,
  fallbackProfile?: GitHubProfileData,
  accessToken?: string
): Promise<{ xpAwarded: number; updatedProfile: GitHubProfileData }> {
  // Server-first GitHub sync and XP grant, with ledger-backed client fallback
  const res = await reportXpEvent({
    type: 'GITHUB_SYNC',
    profile: fallbackProfile,
    accessToken,
    githubUsername: fallbackProfile?.username,
    githubId: fallbackProfile?.githubId ? String(fallbackProfile.githubId) : undefined,
  });
  const finalProfile = res.profile || fallbackProfile;
  if (!finalProfile) {
    throw new Error(res.error || 'Failed to sync GitHub profile with server.');
  }

  // Also update user document directly to ensure immediate persistence across reloads
  try {
    const userRef = doc(db, 'users', userId);
    await updateDoc(userRef, {
      githubProfile: finalProfile,
      githubUsernameLower: finalProfile.username.toLowerCase(),
      githubSyncedAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Direct user doc githubProfile update warning (server may have already written via Admin SDK):', err);
  }

  return { xpAwarded: res.awarded || 0, updatedProfile: finalProfile };
}

export async function disconnectUserGitHubProfile(userId: string): Promise<void> {
  const userRef = doc(db, 'users', userId);
  await updateDoc(userRef, {
    githubProfile: null,
    githubUsernameLower: null,
  });
}

/**
 * Matches a list of GitHub repository contributors against GoBoard users who have connected their GitHub accounts.
 */
export async function matchGitHubContributorsToUsers(
  contributors: ProjectContributor[]
): Promise<{ matchedContributors: ProjectContributor[]; contributorUids: string[] }> {
  if (!contributors || contributors.length === 0) {
    return { matchedContributors: [], contributorUids: [] };
  }

  const lowerNames = Array.from(
    new Set(contributors.map((c) => c.githubUsername.toLowerCase()).filter(Boolean))
  ).slice(0, 30);

  const userMap = new Map<
    string,
    { uid: string; displayName: string; photoURL: string | null; rank: string }
  >();

  // Firestore 'in' queries support up to 30 items
  try {
    if (lowerNames.length > 0) {
      const q = query(usersCol, where('githubUsernameLower', 'in', lowerNames));
      const snap = await getDocs(q);
      snap.docs.forEach((d) => {
        const data = d.data();
        const ghLower = String(
          data.githubUsernameLower || data.githubProfile?.username || ''
        ).toLowerCase();
        if (ghLower) {
          userMap.set(ghLower, {
            uid: d.id,
            displayName: data.displayName || 'Student',
            photoURL: cleanOldFirebaseUrl(data.photoURL) || null,
            rank: getRank(data.xp || 0),
          });
        }
      });
    }
  } catch (err) {
    console.warn('matchGitHubContributorsToUsers lookup error:', err);
  }

  const contributorUidsSet = new Set<string>();
  const matchedContributors: ProjectContributor[] = contributors.map((c) => {
    const match = userMap.get(c.githubUsername.toLowerCase());
    if (match) {
      contributorUidsSet.add(match.uid);
      return {
        ...c,
        goboardUid: match.uid,
        goboardDisplayName: match.displayName,
        goboardPhotoURL: match.photoURL,
        goboardRank: match.rank,
      };
    }
    return c;
  });

  return {
    matchedContributors,
    contributorUids: Array.from(contributorUidsSet),
  };
}

/**
 * Fetches live repository metadata + contributors from GitHub, matches contributors to GoBoard students,
 * and saves the snapshot on the project document in Firestore.
 */
export async function syncAndSaveProjectGitHub(
  projectId: string,
  repoUrl: string,
  options?: {
    openToContributions?: boolean;
    contributionAreas?: string[];
    accessToken?: string;
  }
): Promise<{ githubMeta: ProjectGitHubMeta; contributorUids: string[]; techStack?: string[] }> {
  const parsed = parseGitHubRepoUrl(repoUrl);
  if (!parsed) {
    throw new Error('Please provide a valid GitHub repository URL.');
  }

  const projectRef = doc(db, 'projects', projectId);
  const [{ meta }, projectSnap] = await Promise.all([
    fetchGitHubRepoMetadata(repoUrl, options?.accessToken),
    getDoc(projectRef),
  ]);
  const { matchedContributors, contributorUids } = await matchGitHubContributorsToUsers(
    meta.contributors
  );

  const enrichedMeta: ProjectGitHubMeta = {
    ...meta,
    contributors: matchedContributors,
  };

  const updates: Record<string, any> = {
    githubMeta: enrichedMeta,
    contributorUids,
  };

  if (options?.openToContributions !== undefined) {
    updates.openToContributions = options.openToContributions;
  }
  if (options?.contributionAreas !== undefined) {
    updates.contributionAreas = options.contributionAreas;
  }

  // Keep the tech stack in step with the repo's languages (manual entries are kept).
  let techStack: string[] | undefined;
  if (projectSnap.exists()) {
    const data = projectSnap.data();
    const merged = mergeTechStack(data.techStack, data.techStackAuto, meta.languages);
    const changed =
      JSON.stringify(merged.techStack) !== JSON.stringify(data.techStack || []) ||
      JSON.stringify(merged.techStackAuto) !== JSON.stringify(data.techStackAuto || []);
    if (changed) {
      updates.techStack = merged.techStack;
      updates.techStackAuto = merged.techStackAuto;
    }
    techStack = merged.techStack;
  }

  await updateDoc(projectRef, updates);

  return { githubMeta: enrichedMeta, contributorUids, techStack };
}

export async function updateProjectCollaborationSettings(
  projectId: string,
  userId: string,
  settings: {
    openToContributions: boolean;
    contributionAreas: string[];
    contributionNeedsNote?: string;
    repoUrl?: string;
  }
): Promise<void> {
  const projectRef = doc(db, 'projects', projectId);
  const snap = await getDoc(projectRef);
  if (!snap.exists()) throw new Error('Project not found');
  const data = snap.data();
  if (data.authorUid !== userId) {
    throw new Error('Only the project author can update collaboration settings');
  }

  const updates: Record<string, any> = {
    openToContributions: settings.openToContributions,
    contributionAreas: settings.contributionAreas,
    contributionNeedsNote: settings.contributionNeedsNote?.trim() || null,
  };
  if (settings.repoUrl !== undefined) {
    updates.repoUrl = settings.repoUrl.trim() || null;
  }

  await updateDoc(projectRef, updates);
}

export async function notifyAuthorOfPullRequest(params: {
  authorUid: string;
  senderUid: string;
  senderDisplayName: string;
  projectId: string;
  projectTitle: string;
  prUrlOrTitle: string;
}): Promise<void> {
  if (params.authorUid === params.senderUid) return; // Don't notify self
  await createNotification({
    type: 'pull_request',
    userId: params.authorUid,
    triggerUid: params.senderUid,
    triggerDisplayName: params.senderDisplayName,
    projectId: params.projectId,
    projectTitle: params.projectTitle,
    previewText: `Pull request submitted on "${params.projectTitle}"`,
    message: `${params.senderDisplayName} submitted a Pull Request: ${params.prUrlOrTitle}`,
    link: {
      type: 'project',
      id: params.projectId,
    },
  });
}

/**
 * Returns approved GoBoard projects where the user is a verified GitHub contributor
 * (excluding projects authored by the user themselves, so their own projects and open-source contributions stay distinct).
 */
export async function getUserContributedProjects(userId: string): Promise<Project[]> {
  try {
    const q = query(projectsCol, where('contributorUids', 'array-contains', userId));
    const snap = await getDocs(q);
    return snap.docs
      .map(projectFromDoc)
      .filter((p) => p.authorUid !== userId && !p.isSuspended && p.approvalStatus === 'approved');
  } catch (err) {
    console.warn('getUserContributedProjects error:', err);
    return [];
  }
}

/**
 * Real-time listener for top active GitHub student builders on GoBoard.
 */
export function subscribeToTopGitHubBuilders(
  callback: (
    users: {
      uid: string;
      displayName: string;
      photoURL: string | null;
      xp: number;
      rank: string;
      githubProfile: GitHubProfileData;
    }[]
  ) => void,
  count = 10
) {
  const q = query(usersCol, orderBy('xp', 'desc'), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const builders = snapshot.docs
        .map((d) => {
          const data = d.data();
          if (!data.githubProfile || !data.githubProfile.username) return null;
          return {
            uid: d.id,
            displayName: data.displayName || 'Student',
            photoURL: cleanOldFirebaseUrl(data.photoURL) || null,
            xp: data.xp || 0,
            rank: getRank(data.xp || 0),
            githubProfile: data.githubProfile as GitHubProfileData,
          };
        })
        .filter(Boolean) as {
        uid: string;
        displayName: string;
        photoURL: string | null;
        xp: number;
        rank: string;
        githubProfile: GitHubProfileData;
      }[];

      // Sort by 30-day active coding days, then 30-day commits, then total stars
      builders.sort((a, b) => {
        const daysDiff =
          (b.githubProfile.activeCodingDays30d || 0) -
          (a.githubProfile.activeCodingDays30d || 0);
        if (daysDiff !== 0) return daysDiff;
        const commitsDiff =
          (b.githubProfile.recentCommits30d || 0) -
          (a.githubProfile.recentCommits30d || 0);
        if (commitsDiff !== 0) return commitsDiff;
        return (b.githubProfile.totalStars || 0) - (a.githubProfile.totalStars || 0);
      });

      callback(builders.slice(0, count));
    },
    (err) => {
      console.warn('subscribeToTopGitHubBuilders error:', err);
      callback([]);
    }
  );
}
