import React from 'react';
import { XP_VALUES as CLIENT_XP_VALUES, XP_LIMITS as CLIENT_XP_LIMITS } from '../../../shared/xpRules';

/** The "lit-club" chapter of the docs (moved out of DocsPage.tsx unchanged). */
export function LitClubChapter() {
  return (
    <>
      <p>
        The <strong>Literature Club (Lit Club)</strong> at <code className="font-mono">/lit-club</code> is GoBoard&rsquo;s creative and intellectual writing space. Great universities blend technology with strong storytelling and critical thought — students from <strong>every faculty and department</strong> (Arts, Law, Management, Natural Sciences, Medicine, and Computing) are welcome to publish.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 my-4">
        <div className="p-3.5 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40">
          <div className="font-bold text-xs text-neutral-900 dark:text-white mb-1">Short Stories</div>
          <p className="text-xs text-neutral-500">Original campus fiction, speculative stories, and narrative prose (<code className="font-mono">short-story</code>).</p>
        </div>
        <div className="p-3.5 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40">
          <div className="font-bold text-xs text-neutral-900 dark:text-white mb-1">Poems</div>
          <p className="text-xs text-neutral-500">Verse, spoken-word pieces, and lyrical reflections (<code className="font-mono">poem</code>).</p>
        </div>
        <div className="p-3.5 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40">
          <div className="font-bold text-xs text-neutral-900 dark:text-white mb-1">Essays</div>
          <p className="text-xs text-neutral-500">Technical essays, engineering post-mortems, and cultural commentary (<code className="font-mono">essay</code>).</p>
        </div>
      </div>

      <h3 className="text-base font-bold text-neutral-900 dark:text-white pt-2">
        How Writing Rewards &amp; Review Work
      </h3>
      <ul className="list-disc list-inside space-y-1.5 text-xs text-neutral-600 dark:text-neutral-400">
        <li>
          <strong>Submitting a piece:</strong> Click <strong>Submit Writing</strong> on the Lit Club page, choose your genre, and paste your work. Once an admin approves it, you earn <strong>+{CLIENT_XP_VALUES.SUBMIT_PROJECT + CLIENT_XP_VALUES.PROJECT_APPROVED} XP</strong>.
        </li>
        <li>
          <strong>Editorial review:</strong> Submissions enter the Literature Queue in the Admin Dashboard to check for originality and formatting. Approval awards an additional <strong>+{CLIENT_XP_VALUES.PROJECT_APPROVED} XP</strong>.
        </li>
        <li>
          <strong>Community upvotes &amp; discussion:</strong> Readers can filter by genre, upvote pieces (<code className="font-mono">+{CLIENT_XP_VALUES.RECEIVE_VOTE} XP</code> per upvote once a piece reaches {CLIENT_XP_LIMITS.MIN_VOTES_FOR_XP}+ likes), and leave comments.
        </li>
      </ul>
    </>
  );
}
