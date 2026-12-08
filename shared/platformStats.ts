// Aggregate platform numbers shown on /stats and in the admin dashboard.
// Pure so the server endpoint and the admin live view compute them the same way.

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

type Row = Record<string, unknown>;

export function computePlatformStats(
  users: Row[],
  projects: { total: number; approved: number },
  totalVotes: number,
  now: Date = new Date()
): PlatformStats {
  let verifiedStudents = 0;
  let onboardedStudents = 0;
  let githubConnected = 0;
  let questCompletions = 0;
  const departmentBreakdown: Record<string, number> = {};

  for (const data of users) {
    if (data.verificationStatus === 'verified') verifiedStudents++;
    if (data.onboardingCompletedAt != null) onboardedStudents++;
    if (data.githubProfile != null) githubConnected++;

    const quests = data.completedQuests;
    if (Array.isArray(quests) && quests.length > 0) questCompletions++;

    const dept =
      typeof data.department === 'string' && data.department.trim() ? data.department.trim() : 'Unknown';
    departmentBreakdown[dept] = (departmentBreakdown[dept] ?? 0) + 1;
  }

  const topDepartments = Object.entries(departmentBreakdown)
    .filter(([name]) => name !== 'Unknown')
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([name, count]) => ({ name, count }));

  return {
    totalUsers: users.length,
    verifiedStudents,
    onboardedStudents,
    githubConnected,
    totalProjectsSubmitted: projects.total,
    approvedProjects: projects.approved,
    totalVotes,
    questCompletions,
    departmentBreakdown,
    topDepartments,
    generatedAt: now.toISOString(),
  };
}
