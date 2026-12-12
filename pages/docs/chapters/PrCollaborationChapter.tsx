import React from 'react';
import { CONTRIBUTION_AREAS } from '../../../constants';
import { CodeSnippet } from '../DocsBlocks';

/** The "pr-collaboration" chapter of the docs (moved out of DocsPage.tsx unchanged). */
export function PrCollaborationChapter() {
  return (
    <>
      <p>
        GoBoard encourages students to build together using real open-source workflows. Project authors can enable <strong>Open to Contributions</strong> and tag specific areas ({CONTRIBUTION_AREAS.join(', ')}) where classmates can jump in.
      </p>

      <div className="space-y-3 my-4">
        {[
          ['01', 'Filter by "Open to PRs"', 'Click the "Open to PRs" pill on the home feed to see campus repositories actively welcoming student contributors.'],
          ['02', 'Fork & Clone the Repository', 'Open the project detail page, click the GitHub link, press "Fork" on GitHub, and clone your fork locally.'],
          ['03', 'Create a Focused Topic Branch', 'Create a descriptive branch such as feat/mobile-navbar or fix/auth-redirect rather than committing directly to main.'],
          ['04', 'Test & Push Your Changes', 'Verify your code builds cleanly, ensure no .env or node_modules files are staged, and push your branch to your fork.'],
          ['05', 'Open a Pull Request & Sync', 'Open a Pull Request on GitHub explaining what you changed. Once merged, GoBoard matches your GitHub username to your profile and lists the project under your Contributed Projects!'],
        ].map(([step, title, desc]) => (
          <div
            key={step}
            className="flex gap-3.5 p-3.5 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40"
          >
            <span className="font-mono text-xs font-bold text-neutral-400 pt-0.5">{step}</span>
            <div>
              <div className="font-bold text-xs text-neutral-900 dark:text-white mb-0.5">{title}</div>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">{desc}</p>
            </div>
          </div>
        ))}
      </div>

      <CodeSnippet
        title="Standard Open-Source Pull Request Flow"
        code={`# 1. Keep main in sync
git checkout main
git pull origin main

# 2. Create a topic branch
git checkout -b feat/responsive-table

# 3. Stage, commit, and push
git add src/components/Table.tsx
git commit -m "feat(ui): make course table scrollable on mobile"
git push -u origin feat/responsive-table`}
      />
    </>
  );
}
