import React from 'react';
import { RANKS } from '../../../services/utils';
import { XP_VALUES as CLIENT_XP_VALUES, XP_LIMITS as CLIENT_XP_LIMITS } from '../../../shared/xpRules';
import { Callout } from '../DocsBlocks';

/** The "xp-system" chapter of the docs (moved out of DocsPage.tsx unchanged). */
export function XpSystemChapter() {
  return (
    <>
      <p>
        Experience Points (<strong>XP</strong>) measure verified building, writing, and collaboration on GoBoard. All values below are imported directly from GoBoard&rsquo;s shared rules engine (<code className="font-mono">CLIENT_XP_VALUES</code> and <code className="font-mono">RANKS</code>) so this table never drifts from live platform behavior.
      </p>

      {/* Canonical XP Table */}
      <div id="xp-table" className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800 my-4">
        <table className="w-full text-left text-xs">
          <thead className="bg-neutral-50 dark:bg-neutral-950 text-neutral-600 dark:text-neutral-400 font-mono uppercase tracking-wider text-[11px] border-b border-neutral-200 dark:border-neutral-800">
            <tr>
              <th className="py-3 px-4">Action / Milestone</th>
              <th className="py-3 px-4">Reward</th>
              <th className="py-3 px-4">Frequency</th>
              <th className="py-3 px-4">Verification Rule</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200/70 dark:divide-neutral-800 text-neutral-700 dark:text-neutral-300">
            <tr>
              <td className="py-2.5 px-4 font-semibold">Complete User Onboarding</td>
              <td className="py-2.5 px-4 font-mono font-bold text-emerald-600 dark:text-emerald-400">+{CLIENT_XP_VALUES.ONBOARDING_COMPLETE} XP</td>
              <td className="py-2.5 px-4">One-time</td>
              <td className="py-2.5 px-4">Ledger key <code className="font-mono">onboarding_&#123;uid&#125;</code></td>
            </tr>
            <tr>
              <td className="py-2.5 px-4 font-semibold">Connect GitHub Account</td>
              <td className="py-2.5 px-4 font-mono font-bold text-emerald-600 dark:text-emerald-400">+{CLIENT_XP_VALUES.GITHUB_CONNECT} XP</td>
              <td className="py-2.5 px-4">One-time</td>
              <td className="py-2.5 px-4">Ledger key <code className="font-mono">github_connect_&#123;uid&#125;</code></td>
            </tr>
            <tr>
              <td className="py-2.5 px-4 font-semibold">First Project Bonus</td>
              <td className="py-2.5 px-4 font-mono font-bold text-emerald-600 dark:text-emerald-400">+{CLIENT_XP_VALUES.FIRST_PROJECT} XP</td>
              <td className="py-2.5 px-4">One-time</td>
              <td className="py-2.5 px-4">Paid when your first project is approved</td>
            </tr>
            <tr>
              <td className="py-2.5 px-4 font-semibold">Submit a Project or Lit Club Piece</td>
              <td className="py-2.5 px-4 font-mono font-bold text-emerald-600 dark:text-emerald-400">+{CLIENT_XP_VALUES.SUBMIT_PROJECT} XP</td>
              <td className="py-2.5 px-4">Per approved submission</td>
              <td className="py-2.5 px-4">Paid when an admin approves it</td>
            </tr>
            <tr>
              <td className="py-2.5 px-4 font-semibold">Project or Writing Approved by Admin</td>
              <td className="py-2.5 px-4 font-mono font-bold text-emerald-600 dark:text-emerald-400">+{CLIENT_XP_VALUES.PROJECT_APPROVED} XP</td>
              <td className="py-2.5 px-4">Per approval</td>
              <td className="py-2.5 px-4">Admin queue review</td>
            </tr>
            <tr>
              <td className="py-2.5 px-4 font-semibold">Active GitHub Coding Day</td>
              <td className="py-2.5 px-4 font-mono font-bold text-emerald-600 dark:text-emerald-400">+{CLIENT_XP_VALUES.GITHUB_ACTIVE_DAY} XP</td>
              <td className="py-2.5 px-4">Once per active day</td>
              <td className="py-2.5 px-4">Public push event within last 7 days</td>
            </tr>
            <tr>
              <td className="py-2.5 px-4 font-semibold">3-Day Login Streak Bonus</td>
              <td className="py-2.5 px-4 font-mono font-bold text-emerald-600 dark:text-emerald-400">+{CLIENT_XP_VALUES.LOGIN_STREAK} XP</td>
              <td className="py-2.5 px-4">Every 3 streak days</td>
              <td className="py-2.5 px-4">Triggered when <code className="font-mono">streakDays % 3 === 0</code></td>
            </tr>
            <tr>
              <td className="py-2.5 px-4 font-semibold">Genesis Quest 1: Baby Steps</td>
              <td className="py-2.5 px-4 font-mono font-bold text-emerald-600 dark:text-emerald-400">+{CLIENT_XP_VALUES.QUEST_1_BABY_STEPS} XP</td>
              <td className="py-2.5 px-4">One-time</td>
              <td className="py-2.5 px-4">Automated GitHub Quest Checker</td>
            </tr>
            <tr>
              <td className="py-2.5 px-4 font-semibold">Genesis Quest 2: 0x00. Shell Basics</td>
              <td className="py-2.5 px-4 font-mono font-bold text-emerald-600 dark:text-emerald-400">+{CLIENT_XP_VALUES.QUEST_2_SHELL_BASICS} XP</td>
              <td className="py-2.5 px-4">One-time</td>
              <td className="py-2.5 px-4">Automated GitHub Quest Checker</td>
            </tr>
            <tr>
              <td className="py-2.5 px-4 font-semibold">Campaign Submission Approved</td>
              <td className="py-2.5 px-4 font-mono font-bold text-emerald-600 dark:text-emerald-400">+{CLIENT_XP_VALUES.CAMPAIGN_SUBMISSION_APPROVED} XP</td>
              <td className="py-2.5 px-4">Per campaign</td>
              <td className="py-2.5 px-4">Admin approval of campaign entry</td>
            </tr>
            <tr>
              <td className="py-2.5 px-4 font-semibold">Receive an Upvote</td>
              <td className="py-2.5 px-4 font-mono font-bold text-emerald-600 dark:text-emerald-400">+{CLIENT_XP_VALUES.RECEIVE_VOTE} XP</td>
              <td className="py-2.5 px-4">Per unique voter</td>
              <td className="py-2.5 px-4">Item has {CLIENT_XP_LIMITS.MIN_VOTES_FOR_XP}+ likes; voter account &ge; {CLIENT_XP_LIMITS.MIN_ACCOUNT_AGE_DAYS} days old</td>
            </tr>
            <tr>
              <td className="py-2.5 px-4 font-semibold">10-Vote &amp; 50-Vote Project Milestones</td>
              <td className="py-2.5 px-4 font-mono font-bold text-emerald-600 dark:text-emerald-400">+{CLIENT_XP_VALUES.VOTE_MILESTONE_10} / +{CLIENT_XP_VALUES.VOTE_MILESTONE_50} XP</td>
              <td className="py-2.5 px-4">One-time per project</td>
              <td className="py-2.5 px-4">Reached 10 or 50 verified upvotes</td>
            </tr>
            <tr>
              <td className="py-2.5 px-4 font-semibold">Leave / Receive a Comment</td>
              <td className="py-2.5 px-4 font-mono font-bold text-emerald-600 dark:text-emerald-400">+{CLIENT_XP_VALUES.LEAVE_COMMENT} / +{CLIENT_XP_VALUES.RECEIVE_COMMENT} XP</td>
              <td className="py-2.5 px-4">Capped at {CLIENT_XP_LIMITS.COMMENT_XP_DAILY_CAP} XP/day</td>
              <td className="py-2.5 px-4">On items with {CLIENT_XP_LIMITS.MIN_VOTES_FOR_XP}+ likes</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Shared Ranks Hierarchy */}
      <div id="xp-ranks" className="space-y-3 pt-2">
        <h3 className="text-base font-bold text-neutral-900 dark:text-white">
          Builder Rank Thresholds
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {RANKS.map((r) => (
            <div
              key={r.rank}
              className="p-3.5 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40 flex items-center justify-between"
            >
              <div>
                <div className="text-xs font-bold text-neutral-900 dark:text-white">
                  {r.emoji} {r.rank}
                </div>
                <div className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400 mt-0.5">
                  {r.max !== null
                    ? `${r.min.toLocaleString()} – ${r.max.toLocaleString()} XP`
                    : `${r.min.toLocaleString()}+ XP`}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* How to Level Up Fast */}
      <div id="xp-level-fast" className="space-y-2 pt-2">
        <h3 className="text-base font-bold text-neutral-900 dark:text-white">
          How to Level Up Fast (Reach 100+ XP on Day 1)
        </h3>
        <ul className="list-disc list-inside space-y-1 text-xs text-neutral-600 dark:text-neutral-400">
          <li>
            Complete onboarding (+{CLIENT_XP_VALUES.ONBOARDING_COMPLETE} XP) and connect your GitHub account (+{CLIENT_XP_VALUES.GITHUB_CONNECT} XP) = <strong>40 XP</strong>.
          </li>
          <li>
            Complete <strong>Genesis Quest 01: Baby Steps</strong> (+{CLIENT_XP_VALUES.QUEST_1_BABY_STEPS} XP) and <strong>Genesis Quest 02: 0x00. Shell Basics</strong> (+{CLIENT_XP_VALUES.QUEST_2_SHELL_BASICS} XP) = <strong>115 XP total</strong> (unlocks Rising Dev rank and the Season 1 Campaign vault).
          </li>
          <li>
            Get your first GitHub project approved (+{CLIENT_XP_VALUES.SUBMIT_PROJECT} XP submission, +{CLIENT_XP_VALUES.FIRST_PROJECT} XP first-project bonus, +{CLIENT_XP_VALUES.PROJECT_APPROVED} XP approval) = <strong>+200 XP</strong>.
          </li>
          <li>
            Push commits to public repositories on active coding days (+{CLIENT_XP_VALUES.GITHUB_ACTIVE_DAY} XP/day) and maintain a 3-day login streak (+{CLIENT_XP_VALUES.LOGIN_STREAK} XP).
          </li>
        </ul>
      </div>

      <div id="xp-ledger">
        <Callout type="important" title="Idempotent & Tamper-Resistant XP Ledger">
          Every XP event is recorded with a deterministic idempotency key (such as <code className="font-mono">quest_quest_1_baby_steps_&#123;uid&#125;</code> or <code className="font-mono">approve_&#123;projectId&#125;</code>) in the <code className="font-mono">xpLedger</code> collection and mirrored in your profile&rsquo;s <code className="font-mono">xpLedgerIds</code> array. Firestore security rules enforce <code className="font-mono">allow update, delete: if false;</code> on <code className="font-mono">xpLedger</code>, ensuring:
          <ul className="list-disc list-inside mt-2 space-y-1 text-xs">
            <li>No action can ever grant duplicate XP, even if you click a button twice or refresh mid-request.</li>
            <li>If your network drops, GoBoard automatically reconciles any missing milestone XP the next time your profile loads.</li>
            <li>Non-approval XP is capped at {CLIENT_XP_LIMITS.DAILY_XP_CAP} XP per day and vote XP requires accounts at least {CLIENT_XP_LIMITS.MIN_ACCOUNT_AGE_DAYS} days old.</li>
          </ul>
        </Callout>
      </div>

      <p className="text-xs text-neutral-500 dark:text-neutral-400">
        <strong>Fair Play Policy:</strong> Creating fake accounts to upvote your own posts, committing empty whitespace scripts to farm daily coding XP, or spamming low-effort comments will result in project suspension and XP ledger auditing by admins.
      </p>
    </>
  );
}
