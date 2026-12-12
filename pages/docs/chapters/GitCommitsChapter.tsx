import React from 'react';
import { Callout } from '../DocsBlocks';

/** The "git-commits" chapter of the docs (moved out of DocsPage.tsx unchanged). */
export function GitCommitsChapter() {
  return (
    <>
      <p>
        Every project detail page features a unified <strong>Build Journey</strong> timeline (<code className="font-mono">ProjectTimeline.tsx</code>) that tracks how a project evolves from an initial idea to a launched product.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 my-4">
        <div className="p-3.5 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40">
          <div className="font-bold text-xs text-neutral-900 dark:text-white mb-1">All Activity</div>
          <p className="text-xs text-neutral-500">
            Interleaves author milestone posts and live GitHub commits in chronological order.
          </p>
        </div>
        <div className="p-3.5 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40">
          <div className="font-bold text-xs text-neutral-900 dark:text-white mb-1">Milestones</div>
          <p className="text-xs text-neutral-500">
            Curated release notes, architecture decisions, and progress screenshots posted by the author.
          </p>
        </div>
        <div className="p-3.5 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40">
          <div className="font-bold text-xs text-neutral-900 dark:text-white mb-1">Git Commits</div>
          <p className="text-xs text-neutral-500">
            Up to 20 recent commits fetched live from GitHub with short SHAs, author avatars, and commit links.
          </p>
        </div>
      </div>

      <h3 className="text-base font-bold text-neutral-900 dark:text-white pt-2">
        How to Add a Great Build Journey Milestone
      </h3>
      <p>
        When signed in as the project author, use the <strong>Add Milestone Update</strong> form on your project page. The strongest milestones include: (1) a clear version or milestone title (e.g. <em>v0.2 — Offline Prayer Caching</em>), (2) what problem you solved or learned, and (3) a screenshot of the new feature. You can also update your project&rsquo;s 4-stage status bar across <strong>Idea → Building → Beta → Launched</strong>.
      </p>

      <Callout type="note" title="GitHub API Rate Limits & Caching">
        GoBoard fetches recent commits and open pull requests directly from the GitHub REST API and caches repository metadata in Firestore (<code className="font-mono">githubMeta</code>). Connecting your GitHub account via OAuth in your Profile ensures you use your 5,000 requests/hour authenticated quota rather than the 60 requests/hour anonymous IP limit.
      </Callout>
    </>
  );
}
