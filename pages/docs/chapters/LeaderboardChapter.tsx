import React from 'react';
import { Callout } from '../DocsBlocks';

/** The "leaderboard" chapter of the docs (moved out of DocsPage.tsx unchanged). */
export function LeaderboardChapter() {
  return (
    <>
      <p>
        The GoBoard Leaderboard appears in the right-hand panel on desktop (and via the trophy button on mobile) and highlights consistent builders across two live views:
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-4">
        <div className="p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40">
          <div className="font-bold text-sm text-neutral-900 dark:text-white mb-1">
            1. Top XP Leaderboard
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
            Ranks students by total verified <code className="font-mono">xp</code> (synchronized with <code className="font-mono">seasonXp</code>) earned from projects, quests, Lit Club writings, streaks, and community upvotes.
          </p>
        </div>

        <div className="p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40">
          <div className="font-bold text-sm text-neutral-900 dark:text-white mb-1">
            2. GitHub Builders (30-Day Activity)
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
            Ranks students with linked GitHub accounts by <strong>active coding days in the last 30 days</strong>. Ties are broken first by <strong>30-day commit count</strong> and then by <strong>total repository stars</strong>.
          </p>
        </div>
      </div>

      <h3 className="text-base font-bold text-neutral-900 dark:text-white pt-2">
        What Appears on Your Public Profile
      </h3>
      <p>
        Clicking any student on the leaderboard or a project card opens their <strong>Public Profile Modal</strong>, displaying their current rank badge, total XP, department and academic level, verified Student ID badge (if verified), GitHub 30-day commit stats, pinned repositories, top programming languages, published projects, and open-source contributions to other classmates&rsquo; projects.
      </p>

      <h3 className="text-base font-bold text-neutral-900 dark:text-white pt-2">
        Community Guidelines
      </h3>
      <ul className="list-disc list-inside space-y-1 text-xs text-neutral-600 dark:text-neutral-400">
        <li>Compete on real engineering effort — ship working code, clear documentation, and thoughtful designs.</li>
        <li>Upvote and leave constructive feedback on classmates&rsquo; projects across all levels.</li>
        <li>Keep pull request reviews and comment threads respectful and specific.</li>
      </ul>

      <Callout type="tip" title="Beat Your Own Streak First">
        Don&rsquo;t worry if 400-level students have higher total XP when you join. The <strong>Builders</strong> tab measures the last 30 days of coding activity — a 100-level student who pushes code four days a week will outrank a senior who hasn&rsquo;t committed in a month.
      </Callout>
    </>
  );
}
