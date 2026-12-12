import React from 'react';

/** The "glossary" chapter of the docs (moved out of DocsPage.tsx unchanged). */
export function GlossaryChapter() {
  return (
    <>
      <h3 className="text-base font-bold text-neutral-900 dark:text-white">
        Platform &amp; Developer Glossary
      </h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 my-4 text-xs">
        {[
          ['XP (Experience Points)', 'Verified progression points earned by shipping projects, completing quests, writing in the Lit Club, and coding on GitHub.'],
          ['Rank', 'Your builder tier (from Freshman Coder at 0 XP up to Hall of Fame at 2,000+ XP) derived automatically from your total XP.'],
          ['XP Ledger', 'The idempotent audit log (xpLedger & xpLedgerIds) that guarantees every milestone is credited once and cannot be duplicated.'],
          ['Genesis Quest', 'A hands-on Git or Linux terminal challenge graded automatically by inspecting your public GoQuests repository.'],
          ['Quest Grader', 'The serverless testing engine (/api/quest-check) that verifies your repository structure, README, and Bash scripts.'],
          ['Pull Request (PR)', 'A GitHub contribution proposing code changes from your forked branch into another student’s repository.'],
          ['Fork & Branch', 'A personal copy of a repository on GitHub (fork) and an isolated line of commits (branch) used for safe collaboration.'],
          ['Build Journey', 'The unified timeline on every project page combining manual milestone updates with live GitHub commits.'],
          ['GoCoins (GC)', 'Seasonal reward units tracked in your Student Wallet and converted to Nigerian Naira transfers on Payday.'],
          ['Season', 'An academic competition cycle featuring quests, a flagship faculty campaign, and a scheduled Payday payout.'],
        ].map(([term, def]) => (
          <div
            key={term}
            className="p-3.5 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40"
          >
            <div className="font-mono font-bold text-neutral-900 dark:text-white mb-0.5">{term}</div>
            <p className="text-neutral-600 dark:text-neutral-400 leading-relaxed">{def}</p>
          </div>
        ))}
      </div>

      <h3 className="text-base font-bold text-neutral-900 dark:text-white pt-3">
        Changelog (Newest First)
      </h3>
      <div className="space-y-3 mt-3">
        {[
          {
            version: 'v2.4 — November 2026',
            title: 'GoBoard Docs v2, Onboarding Guard & Pre-Launch Hardening',
            items: [
              'Expanded documentation to 19 verified chapters with scroll-spy navigation, mobile chapter picker, and shared XP/Rank constants.',
              'Streamlined Campaign submissions to use GitHub repositories plus Figma or Google Drive links without redundant image uploads.',
              'Hardened Quest Checker authentication, Firestore data sanitization, and multi-step onboarding completion.',
            ],
          },
          {
            version: 'v2.2 — October 2026',
            title: 'Genesis Quests, Prayer Book Redesign Campaign & Idempotent XP Ledger',
            items: [
              'Launched automated GitHub Quest Checker for Quest 01 (Baby Steps) and Quest 02 (0x00. Shell Basics).',
              'Introduced the Season 1 GoUni Prayer Book Redesign Campaign with a 100-XP vault unlock and 100-point rubric.',
              'Added server-first idempotent XP ledger (/api/xp-event) with automatic profile milestone reconciliation.',
            ],
          },
          {
            version: 'v2.0 — October 2026',
            title: 'GitHub Collaboration, Live Commit Timelines & Lit Club',
            items: [
              'Added one-click GitHub repository import, 30-day Builders leaderboard, and live Git commits inside project Build Journeys.',
              'Launched the Literature Club (/lit-club) for campus short stories, poetry, and essays alongside Student ID verification.',
            ],
          },
        ].map((release) => (
          <div
            key={release.version}
            className="p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900"
          >
            <div className="font-mono text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
              {release.version}
            </div>
            <div className="font-bold text-sm text-neutral-900 dark:text-white mt-0.5 mb-2">
              {release.title}
            </div>
            <ul className="list-disc list-inside space-y-1 text-xs text-neutral-600 dark:text-neutral-400">
              {release.items.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </>
  );
}
