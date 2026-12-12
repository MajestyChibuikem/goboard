import React from 'react';
import { CodeSnippet, Callout } from '../DocsBlocks';

/** The "git-primer" chapter of the docs (moved out of DocsPage.tsx unchanged). */
export function GitPrimerChapter() {
  return (
    <>
      <p>
        <strong>Git</strong> records every change in a project, like track changes in Word but for code. <strong>GitHub</strong> puts that history online, like a public portfolio. Employers check it when they hire. Every commit is timestamped, which is why GoBoard can trust your work.
      </p>

      <div id="git-terms" className="space-y-2 pt-2">
        <h3 className="text-base font-bold text-neutral-900 dark:text-white">
          Key Terms Every Builder Should Know
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          {[
            ['Repository (Repo)', 'A project folder tracked by Git, containing all files and their full change history.'],
            ['Commit', 'A saved snapshot of your changes with a unique SHA hash, timestamp, and message.'],
            ['Branch', 'An independent line of development (e.g. feat/dark-mode) so you can experiment safely.'],
            ['Remote (origin)', 'The online copy of your repository hosted on GitHub.'],
            ['Clone', 'Downloading a repository from GitHub onto your computer with its full Git history.'],
            ['Fork', 'Making your own personal copy of someone else’s repository on GitHub so you can contribute.'],
            ['Push', 'Uploading your local commits to GitHub.'],
            ['Pull', 'Downloading the latest commits from GitHub into your local folder.'],
            ['Pull Request (PR)', 'A request asking a project owner to review and merge your branch into their repository.'],
            ['Merge', 'Combining changes from one branch into another (such as merging a feature branch into main).'],
          ].map(([term, def]) => (
            <div
              key={term}
              className="p-3 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40"
            >
              <span className="font-mono font-bold text-neutral-900 dark:text-white">{term}:</span>{' '}
              <span className="text-neutral-600 dark:text-neutral-400">{def}</span>
            </div>
          ))}
        </div>
      </div>

      <div id="git-commands" className="space-y-2 pt-2">
        <h3 className="text-base font-bold text-neutral-900 dark:text-white">
          First-Time Setup &amp; Everyday Loop
        </h3>
        <CodeSnippet
          title="One-Time Git Identity Setup"
          code={`git config --global user.name "Your Name"
git config --global user.email "you@example.com"`}
        />
        <CodeSnippet
          title="The Everyday Git Loop"
          code={`git init                         # start tracking a folder
git status                       # see what changed
git add .                        # stage changes
git commit -m "feat: add login"  # save a snapshot
git remote add origin <repo-url>
git push -u origin main          # upload
git pull                         # download latest`}
        />
      </div>

      <div id="git-safety" className="space-y-2 pt-2">
        <h3 className="text-base font-bold text-neutral-900 dark:text-white">
          Protecting Secrets with <code className="font-mono">.gitignore</code> &amp; Writing Clean Commits
        </h3>
        <p>
          Create a file named <code className="font-mono">.gitignore</code> in your project root before running <code className="font-mono">git add .</code> so heavy folders and private API keys are never uploaded to GitHub:
        </p>
        <CodeSnippet
          title=".gitignore Example"
          language="text"
          code={`node_modules/
dist/
.env
.env.local
*.log
.DS_Store`}
        />
        <p className="text-xs text-neutral-600 dark:text-neutral-400">
          <strong>Commit Message Prefixes:</strong> Use clear prefixes so teammates and lecturers can scan your history: <code className="font-mono">feat:</code> (new feature), <code className="font-mono">fix:</code> (bug fix), <code className="font-mono">docs:</code> (README or comments), <code className="font-mono">refactor:</code> (code cleanup).
        </p>
      </div>

      <div id="git-problems" className="space-y-2 pt-2">
        <h3 className="text-base font-bold text-neutral-900 dark:text-white">
          Common Problems &amp; How to Fix Them
        </h3>
        <ul className="list-disc list-inside space-y-1.5 text-xs text-neutral-600 dark:text-neutral-400">
          <li>
            <strong>Rejected push (<code className="font-mono">fetch first</code> / <code className="font-mono">non-fast-forward</code>):</strong> GitHub has changes (such as a README edited in the browser) that your laptop doesn&rsquo;t have yet. Run <code className="font-mono">git pull --rebase origin main</code>, then run <code className="font-mono">git push</code> again.
          </li>
          <li>
            <strong>Merge conflicts:</strong> Open the file marked by Git, look for the <code className="font-mono">&lt;&lt;&lt;&lt;&lt;&lt;&lt;</code>, <code className="font-mono">=======</code>, and <code className="font-mono">&gt;&gt;&gt;&gt;&gt;&gt;&gt;</code> markers, keep the correct lines, delete the conflict markers, and run <code className="font-mono">git add . &amp;&amp; git commit -m &quot;fix: resolve merge conflict&quot;</code>.
          </li>
          <li>
            <strong>Accidentally committed a secret (<code className="font-mono">.env</code> or API key):</strong> Immediately revoke/rotate the key in your provider dashboard first (deleting the file in a later commit still leaves the key visible in old commit history), then add <code className="font-mono">.env</code> to <code className="font-mono">.gitignore</code> and remove it from tracking with <code className="font-mono">git rm --cached .env</code>.
          </li>
        </ul>
      </div>

      <Callout type="note" title="New to Git?">
        New to this? <strong>Genesis Quest 01: Baby Steps</strong> walks you through creating your first repository and README step by step.
      </Callout>
    </>
  );
}
