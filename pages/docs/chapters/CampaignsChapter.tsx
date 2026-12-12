import React from 'react';
import { Search } from 'lucide-react';
import { XP_VALUES as CLIENT_XP_VALUES } from '../../../shared/xpRules';

/** The "campaigns" chapter of the docs (moved out of DocsPage.tsx unchanged). */
export function CampaignsChapter() {
  return (
    <>
      <p>
        <strong>Campaigns</strong> are time-boxed campus challenges that point student engineering and UI/UX talent at real Godfrey Okoye University needs.
      </p>

      <div id="campaigns-prayerbook" className="p-5 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40 space-y-2 my-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
            Season 01 Active Campaign
          </span>
          <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
            Unlocks at 100 XP · +{CLIENT_XP_VALUES.CAMPAIGN_SUBMISSION_APPROVED} XP on Approval
          </span>
        </div>
        <h3 className="text-base font-bold text-neutral-900 dark:text-white">
          The GoUni Prayer Book Redesign Campaign
        </h3>
        <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
          Every student at Godfrey Okoye University uses the GoUni Prayer Book for daily Angelus, morning and night prayers, campus Mass responses, and hymns. Your challenge is to redesign it into a calm, legible, offline-first mobile experience covering at least <strong>4 core screens</strong>: (1) Smart Home / Daily Routine, (2) Distraction-Free Prayer Reader, (3) Instant Search &amp; Bookmarks, and (4) Campus Chapel &amp; Chant Mode.
        </p>
      </div>

      <div id="campaigns-submission" className="space-y-2 pt-2">
        <h3 className="text-base font-bold text-neutral-900 dark:text-white">
          How to Join &amp; What to Submit
        </h3>
        <ul className="list-disc list-inside space-y-1.5 text-xs text-neutral-600 dark:text-neutral-400">
          <li>
            <strong>Reach 100 XP:</strong> Complete onboarding, connect GitHub, and finish Genesis Quests 01 &amp; 02 (or ship a project) to unlock the Campaign Vault.
          </li>
          <li>
            <strong>Choose Solo or Duo Team:</strong> Compete individually (<strong>Solo Designer</strong>) or pair up with one classmate (<strong>Duo Team</strong>, linking their GitHub <code className="font-mono">@username</code> or GoBoard display name).
          </li>
          <li>
            <strong>Public GitHub Repository with 80+ Word Pitch:</strong> Create a public repository whose root <code className="font-mono">README.md</code> contains a written UX pitch of <strong>at least 80 words</strong> and includes your design link.
          </li>
          <li>
            <strong>Accessible Figma or Google Drive Link:</strong> Provide a public <strong>Figma</strong> prototype link or an accessible <strong>Google Drive</strong> link. To keep GoBoard fast and lightweight, all screenshots and visual assets live inside your GitHub repository, Figma file, or Google Drive folder — no screenshot uploads are required in the submission form.
          </li>
        </ul>
      </div>

      <div id="campaigns-rubric" className="space-y-2 pt-3">
        <h3 className="text-base font-bold text-neutral-900 dark:text-white">
          100-Point Judging Rubric
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          {[
            ['1. UX Problem Solving & Navigation', '35 pts'],
            ['2. Visual Craft, Typography & Accessibility', '25 pts'],
            ['3. Figma Prototype & README Pitch Clarity', '20 pts'],
            ['4. Verified Student Community Votes', '20 pts'],
          ].map(([criterion, pts]) => (
            <div
              key={criterion}
              className="flex items-center justify-between p-3 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900"
            >
              <span className="font-medium text-neutral-800 dark:text-neutral-200">{criterion}</span>
              <span className="font-mono font-bold text-neutral-900 dark:text-white">{pts}</span>
            </div>
          ))}
        </div>
        <p className="text-xs text-neutral-500">
          Note: Firestore security rules block authors and duo partners from voting on their own campaign submissions.
        </p>
      </div>
    </>
  );
}
