import React from 'react';
import { Check } from 'lucide-react';
import { Callout } from '../DocsBlocks';

/** The "admins" chapter of the docs (moved out of DocsPage.tsx unchanged). */
export function AdminsChapter() {
  return (
    <>
      <p>
        Users with <code className="font-mono">isAdmin: true</code> on their Firestore user document can access the <strong>Admin Dashboard</strong> (<code className="font-mono">/admin</code>). The dashboard is organized into focused operational tabs:
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 my-4">
        {[
          [
            '1. Campaigns (design-campaign)',
            'Create a campaign from a preset (Redesign an existing app, Design only, or Build from scratch), edit it, set its dates and publish it. If a campaign has a qualifier, review the work students send and pass it or say what to fix. For team campaigns, pair up students without a complete team once teams lock (Suggest teams does most of it). Then inspect entries: repository, design link, working app, team and pull requests. Approve entries (+50 XP for everyone on them), reject with revision feedback, or mark winners.',
          ],
          [
            '2. Student ID Verification (id-verification)',
            'Open uploaded Godfrey Okoye University Student ID cards in the full-screen lightbox inspector. Confirm name and matriculation details, then click Verify or Reject with a clear reason.',
          ],
          [
            '3. Payday & Economy (payday)',
            'Update season configuration (title, conversion rate, payday date), inspect verified students with GoCoins and saved bank details, export payout sheets to CSV, and mark students as paid.',
          ],
          [
            '4. Project Queue (projects)',
            'Review pending student software submissions. Verify that the GitHub repository opens and contains real source code before clicking Approve (pays the student +100 XP, or +200 XP for their first project) or Reject.',
          ],
          [
            '5. Literature Queue (literature)',
            'Review pending short stories, poems, and essays submitted to the Lit Club. Approve original student writing (pays +100 XP) or return with feedback.',
          ],
          [
            '6. XP History & Audit (xp-history)',
            'View the live audit stream of XP events across all users, inspect per-student milestone breakdowns, and run one-click Reconcile XP for a single student or all users.',
          ],
        ].map(([title, desc]) => (
          <div
            key={title}
            className="p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40"
          >
            <div className="font-bold text-xs text-neutral-900 dark:text-white mb-1">{title}</div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">{desc}</p>
          </div>
        ))}
      </div>

      <Callout type="tip" title="Daily Admin Checklist (5 Minutes)">
        <ol className="list-decimal list-inside space-y-1 text-xs">
          <li>Clear the <strong>Project Queue</strong> and <strong>Literature Queue</strong> so students receive their approval XP within 24 hours.</li>
          <li>Review any pending uploads in <strong>Student ID Verification</strong>.</li>
          <li>Check <strong>Campaigns</strong> for new entries, and open each link before approving.</li>
          <li>Spot-check the <strong>XP History &amp; Audit</strong> feed and run <em>Reconcile All Users</em> if any student reports a network sync hiccup.</li>
        </ol>
      </Callout>
    </>
  );
}
