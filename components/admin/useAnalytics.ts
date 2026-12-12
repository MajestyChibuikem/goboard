import { useEffect, useState } from 'react';
import { subscribeToPlatformStatsLive, PlatformStats } from '../../services/telemetryService';
import { useToast } from '../Toast';

// Moved out of AdminQueue.tsx unchanged; AdminQueue calls this hook so the state
// lives as long as the admin page does (switching tabs keeps drafts and filters).

/** Live platform numbers for the Analytics tab, and copying them as a report. */
export function useAnalytics() {
  const { toast } = useToast();
  const [platformStats, setPlatformStats] = useState<PlatformStats | null>(null);
  const [statsCopied, setStatsCopied] = useState(false);

  useEffect(() => {
    const unsub = subscribeToPlatformStatsLive((stats) => {
      setPlatformStats(stats);
    });
    return () => unsub();
  }, []);

  const handleCopyImpactReport = () => {
    if (!platformStats) return;
    const text = [
      `📊 GoBoard Platform Impact Report (Godfrey Okoye University)`,
      `Generated: ${new Date(platformStats.generatedAt).toLocaleString()}`,
      `--------------------------------------------------`,
      `• Registered Students: ${platformStats.totalUsers}`,
      `• Verified GoUni Students: ${platformStats.verifiedStudents} (with official ID)`,
      `• Onboarded Developers: ${platformStats.onboardedStudents}`,
      `• GitHub Profiles Connected: ${platformStats.githubConnected}`,
      `• Approved Software Projects: ${platformStats.approvedProjects} (${platformStats.totalProjectsSubmitted} total submissions)`,
      `• Quest Skill Completions: ${platformStats.questCompletions}`,
      `• Peer Votes Cast: ${platformStats.totalVotes}`,
      `--------------------------------------------------`,
      `Top Departments:`,
      ...platformStats.topDepartments.map((d, i) => `  ${i + 1}. ${d.name}: ${d.count} student(s)`),
      `--------------------------------------------------`,
      `Live Verification Link: https://goboard-psi.vercel.app/stats`,
    ].join('\n');

    navigator.clipboard.writeText(text);
    setStatsCopied(true);
    toast('Impact Report copied to clipboard!', 'success');
    setTimeout(() => setStatsCopied(false), 2500);
  };

  return { platformStats, statsCopied, handleCopyImpactReport };
}
export type AnalyticsState = ReturnType<typeof useAnalytics>;
