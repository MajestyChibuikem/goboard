import React from 'react';
import { Button } from '../Button';
import {
  Check,
  Trophy,
  Zap,
  ExternalLink,
  Copy,
  Building2,
  BarChart3,
  Users,
  FolderGit2,
  Github,
  ShieldCheck,
} from 'lucide-react';
import type { AnalyticsState } from './useAnalytics';

/** The "analytics" tab of the admin page (moved out of AdminQueue.tsx unchanged). */
export function AnalyticsTab({ analytics }: { analytics: AnalyticsState }) {
  const { platformStats, statsCopied, handleCopyImpactReport } = analytics;

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Action Header Banner */}
      <div className="p-6 rounded-3xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-2xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <BarChart3 className="w-5 h-5 text-amber-500" />
            <h2 className="text-lg font-bold text-neutral-900 dark:text-neutral-100">
              Platform Telemetry & VC Pitch Analytics
            </h2>
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-xl leading-relaxed">
            Aggregated, privacy-compliant usage metrics for demonstrating real campus adoption
            to Vice Chancellor Prof. Christian Anieke and faculty leadership.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 w-full sm:w-auto">
          <Button
            variant="outline"
            onClick={handleCopyImpactReport}
            disabled={!platformStats}
            className="w-full sm:w-auto text-xs px-3.5 py-2 rounded-xl flex items-center justify-center gap-2 cursor-pointer"
          >
            {statsCopied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{statsCopied ? 'Report Copied!' : 'Copy Impact Report'}</span>
          </Button>

          <a
            href="/stats"
            target="_blank"
            rel="noreferrer"
            className="w-full sm:w-auto"
          >
            <Button
              variant="primary"
              className="w-full sm:w-auto text-xs px-3.5 py-2 rounded-xl flex items-center justify-center gap-2 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Public /stats Page</span>
            </Button>
          </a>
        </div>
      </div>

      {!platformStats ? (
        <div className="p-12 text-center text-sm text-neutral-400 animate-pulse">
          Loading platform telemetry...
        </div>
      ) : (
        <>
          {/* Stat Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
            <div className="p-4 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-2xs">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold text-neutral-400">Total Students</span>
                <Users className="w-4 h-4 text-blue-500" />
              </div>
              <div className="text-2xl font-extrabold text-neutral-900 dark:text-neutral-100">
                {platformStats.totalUsers}
              </div>
              <div className="text-[10px] text-neutral-400 mt-0.5">Registered accounts</div>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-2xs">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold text-neutral-400">Verified GoUni</span>
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
                {platformStats.verifiedStudents}
              </div>
              <div className="text-[10px] text-neutral-400 mt-0.5">With student ID card</div>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-2xs">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold text-neutral-400">Live Projects</span>
                <FolderGit2 className="w-4 h-4 text-amber-500" />
              </div>
              <div className="text-2xl font-extrabold text-neutral-900 dark:text-neutral-100">
                {platformStats.approvedProjects}
              </div>
              <div className="text-[10px] text-neutral-400 mt-0.5">
                {platformStats.totalProjectsSubmitted} submitted
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-2xs">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold text-neutral-400">GitHub Linked</span>
                <Github className="w-4 h-4 text-purple-500" />
              </div>
              <div className="text-2xl font-extrabold text-neutral-900 dark:text-neutral-100">
                {platformStats.githubConnected}
              </div>
              <div className="text-[10px] text-neutral-400 mt-0.5">Connected accounts</div>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-2xs">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold text-neutral-400">Quest Badges</span>
                <Trophy className="w-4 h-4 text-amber-500" />
              </div>
              <div className="text-2xl font-extrabold text-neutral-900 dark:text-neutral-100">
                {platformStats.questCompletions}
              </div>
              <div className="text-[10px] text-neutral-400 mt-0.5">Skill milestones</div>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-2xs">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold text-neutral-400">Peer Reviews</span>
                <Zap className="w-4 h-4 text-blue-500" />
              </div>
              <div className="text-2xl font-extrabold text-neutral-900 dark:text-neutral-100">
                {platformStats.totalVotes}
              </div>
              <div className="text-[10px] text-neutral-400 mt-0.5">Votes & feedback</div>
            </div>
          </div>

          {/* Department Breakdown Section */}
          <div className="p-6 rounded-3xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-2xs">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-amber-500" />
                  Department Representation
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Breakdown of active GoUni students by faculty program
                </p>
              </div>
              <span className="text-xs text-neutral-400 font-mono">
                Updated: {new Date(platformStats.generatedAt).toLocaleTimeString()}
              </span>
            </div>

            {platformStats.topDepartments.length === 0 ? (
              <div className="py-8 text-center text-xs text-neutral-400">
                No department data collected yet.
              </div>
            ) : (
              <div className="space-y-3.5 pt-2">
                {platformStats.topDepartments.map((dept) => {
                  const maxVal = Math.max(...platformStats.topDepartments.map((d) => d.count), 1);
                  const percent = Math.round((dept.count / maxVal) * 100);
                  return (
                    <div key={dept.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-neutral-700 dark:text-neutral-300">
                          {dept.name}
                        </span>
                        <span className="text-neutral-400 font-mono">
                          {dept.count} student{dept.count === 1 ? '' : 's'}
                        </span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-amber-500 transition duration-300"
                          style={{ width: `${Math.max(percent, 8)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
