import { describe, it, expect } from 'vitest';
import { computePlatformStats } from '../../shared/platformStats';

describe('computePlatformStats', () => {
  it('aggregates counts without exposing individual records', () => {
    const stats = computePlatformStats(
      [
        { verificationStatus: 'verified', onboardingCompletedAt: 'x', githubProfile: true, completedQuests: ['q1'], department: 'Computer Science' },
        { verificationStatus: 'none', onboardingCompletedAt: null, githubProfile: null, completedQuests: [], department: ' Computer Science ' },
        { department: '' },
      ],
      { total: 5, approved: 3 },
      7,
      new Date('2026-12-08T00:00:00Z')
    );
    expect(stats).toEqual({
      totalUsers: 3,
      verifiedStudents: 1,
      onboardedStudents: 1,
      githubConnected: 1,
      totalProjectsSubmitted: 5,
      approvedProjects: 3,
      totalVotes: 7,
      questCompletions: 1,
      departmentBreakdown: { 'Computer Science': 2, Unknown: 1 },
      topDepartments: [{ name: 'Computer Science', count: 2 }],
      generatedAt: '2026-12-08T00:00:00.000Z',
    });
  });
});
