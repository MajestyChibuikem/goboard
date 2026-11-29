import {
  collection,
  getDocs,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { db } from './firebase';

export interface PlatformStats {
  totalUsers: number;
  verifiedStudents: number;
  onboardedStudents: number;
  githubConnected: number;
  totalProjectsSubmitted: number;
  approvedProjects: number;
  totalVotes: number;
  questCompletions: number;
  departmentBreakdown: Record<string, number>;
  topDepartments: { name: string; count: number }[];
  generatedAt: string; // ISO string
}

function computeStatsFromDocs(
  userDocs: { data: () => Record<string, unknown> }[],
  projectDocs: { data: () => Record<string, unknown> }[],
  totalVotes: number
): PlatformStats {
  const totalUsers = userDocs.length;

  let verifiedStudents = 0;
  let onboardedStudents = 0;
  let githubConnected = 0;
  let questCompletions = 0;
  const departmentBreakdown: Record<string, number> = {};

  for (const doc of userDocs) {
    const data = doc.data();

    if (data.verificationStatus === 'verified') verifiedStudents++;
    if (data.onboardingCompletedAt != null) onboardedStudents++;
    if (data.githubProfile != null) githubConnected++;

    const quests = data.completedQuests;
    if (Array.isArray(quests) && quests.length > 0) questCompletions++;

    const dept = typeof data.department === 'string' && data.department.trim()
      ? data.department.trim()
      : 'Unknown';
    departmentBreakdown[dept] = (departmentBreakdown[dept] ?? 0) + 1;
  }

  const totalProjectsSubmitted = projectDocs.length;
  const approvedProjects = projectDocs.filter(
    (d) => d.data().approvalStatus === 'approved'
  ).length;

  const topDepartments = Object.entries(departmentBreakdown)
    .filter(([name]) => name !== 'Unknown')
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([name, count]) => ({ name, count }));

  return {
    totalUsers,
    verifiedStudents,
    onboardedStudents,
    githubConnected,
    totalProjectsSubmitted,
    approvedProjects,
    totalVotes,
    questCompletions,
    departmentBreakdown,
    topDepartments,
    generatedAt: new Date().toISOString(),
  };
}

export async function getPlatformStats(): Promise<PlatformStats> {
  // Fetch users (capped at 500)
  let userDocs: { data: () => Record<string, unknown> }[] = [];
  try {
    const usersSnap = await getDocs(query(collection(db, 'users'), limit(500)));
    userDocs = usersSnap.docs as unknown as { data: () => Record<string, unknown> }[];
  } catch (err) {
    console.warn('[telemetry] Could not read users collection:', err);
  }

  // Fetch projects
  let projectDocs: { data: () => Record<string, unknown> }[] = [];
  try {
    const projectsSnap = await getDocs(collection(db, 'projects'));
    projectDocs = projectsSnap.docs as unknown as { data: () => Record<string, unknown> }[];
  } catch (err) {
    console.warn('[telemetry] Could not read projects collection:', err);
  }

  // Count votes
  let totalVotes = 0;
  try {
    const votesSnap = await getDocs(collection(db, 'votes'));
    totalVotes = votesSnap.size;
  } catch (err) {
    console.warn('[telemetry] Could not read votes collection:', err);
  }

  return computeStatsFromDocs(userDocs, projectDocs, totalVotes);
}

export function subscribeToPlatformStatsLive(
  callback: (stats: PlatformStats) => void
): () => void {
  // We keep a local cache of the latest snapshot from each collection
  // so either listener can trigger a full recompute.
  type DocLike = { data: () => Record<string, unknown> };
  let latestUserDocs: DocLike[] = [];
  let latestProjectDocs: DocLike[] = [];
  let latestVoteCount = 0;

  const recompute = () => {
    const stats = computeStatsFromDocs(
      latestUserDocs,
      latestProjectDocs,
      latestVoteCount
    );
    callback(stats);
  };

  const unsubUsers = onSnapshot(
    query(collection(db, 'users'), limit(500)),
    (snap) => {
      latestUserDocs = snap.docs as unknown as DocLike[];
      recompute();
    },
    (err) => {
      console.warn('[telemetry] users onSnapshot error:', err);
    }
  );

  const unsubProjects = onSnapshot(
    collection(db, 'projects'),
    (snap) => {
      latestProjectDocs = snap.docs as unknown as DocLike[];
      recompute();
    },
    (err) => {
      console.warn('[telemetry] projects onSnapshot error:', err);
    }
  );

  return () => {
    unsubUsers();
    unsubProjects();
  };
}
