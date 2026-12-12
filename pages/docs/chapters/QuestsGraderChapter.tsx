import React from 'react';
import { Check } from 'lucide-react';
import { ACTIVE_QUESTS } from '../../../shared/questsConfig';

/** The "quests-grader" chapter of the docs (moved out of DocsPage.tsx unchanged). */
export function QuestsGraderChapter() {
  return (
    <>
      <p>
        Genesis Quests are practical developer challenges built into the Season 1 curriculum. When you click <strong>Run Checker</strong> in the Quests modal, GoBoard&rsquo;s backend (<code className="font-mono">/api/quest-check</code>) queries the GitHub API to inspect your public <code className="font-mono">GoQuests</code> repository and grade your files in real time.
      </p>

      {/* Quest Overview Table */}
      <div id="quests-overview" className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800 my-4">
        <table className="w-full text-left text-xs">
          <thead className="bg-neutral-50 dark:bg-neutral-950 text-neutral-600 dark:text-neutral-400 font-mono uppercase tracking-wider text-[11px] border-b border-neutral-200 dark:border-neutral-800">
            <tr>
              <th className="py-3 px-4">Quest</th>
              <th className="py-3 px-4">Skill Taught</th>
              <th className="py-3 px-4">Reward</th>
              <th className="py-3 px-4">What the Grader Checks</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200/70 dark:divide-neutral-800">
            {ACTIVE_QUESTS.map((q) => (
              <tr key={q.id}>
                <td className="py-3 px-4 font-bold text-neutral-900 dark:text-white">
                  {q.numberLabel}: {q.title}
                </td>
                <td className="py-3 px-4 text-neutral-600 dark:text-neutral-400">{q.subtitle}</td>
                <td className="py-3 px-4 font-mono font-bold text-emerald-600 dark:text-emerald-400">
                  +{q.xpReward} XP
                </td>
                <td className="py-3 px-4 font-mono text-[11px] text-neutral-600 dark:text-neutral-400">
                  {q.tasks.map((t) => t.filePath).join(', ')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Detailed Quest Specs */}
      <div id="quests-walkthroughs" className="space-y-4 pt-2">
        {ACTIVE_QUESTS.map((quest) => (
          <div
            key={quest.id}
            className="p-5 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/40 dark:bg-neutral-950/40 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-sm text-neutral-900 dark:text-white">
                {quest.numberLabel}: {quest.title}
              </div>
              <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                +{quest.xpReward} XP · Repo: {quest.targetRepoName}
              </span>
            </div>
            <p className="text-xs text-neutral-600 dark:text-neutral-400">{quest.overview}</p>
            <div className="space-y-2">
              {quest.tasks.map((task) => (
                <div
                  key={task.id}
                  className="p-3 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200/70 dark:border-neutral-800 text-xs"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-semibold text-neutral-900 dark:text-white">
                      {task.number} — {task.title}
                    </span>
                    <code className="font-mono text-[11px] px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
                      {task.filePath}
                    </code>
                  </div>
                  <p className="text-neutral-500 dark:text-neutral-400">{task.instructions}</p>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Troubleshooting Failed Checks */}
      <div id="quests-troubleshooting" className="space-y-2 pt-3">
        <h3 className="text-base font-bold text-neutral-900 dark:text-white">
          Troubleshooting a Failed Grader Check
        </h3>
        <ul className="list-disc list-inside space-y-1.5 text-xs text-neutral-600 dark:text-neutral-400">
          <li>
            <strong>Repository is private or a fork:</strong> Your <code className="font-mono">GoQuests</code> repository must be <strong>Public</strong> and created directly by you (not forked from another student).
          </li>
          <li>
            <strong>Repository name mismatch:</strong> Ensure the repository is named <code className="font-mono">GoQuests</code> (without spaces or typos).
          </li>
          <li>
            <strong>README missing required phrase:</strong> For Quest 01, your root <code className="font-mono">README.md</code> must be at least 15 characters long and include the phrase <code className="font-mono">Baby Steps</code> (case-insensitive).
          </li>
          <li>
            <strong>Missing <code className="font-mono">#!/bin/bash</code> on Line 1:</strong> Every Quest 02 script (<code className="font-mono">0-current_working_directory</code>, <code className="font-mono">1-listit</code>, <code className="font-mono">2-gouni_lab</code>) must start with <code className="font-mono">#!/bin/bash</code> on the very first line, followed by the exact command on Line 2.
          </li>
          <li>
            <strong>Windows CRLF line endings or extra file extensions:</strong> Do not add <code className="font-mono">.sh</code> or <code className="font-mono">.txt</code> to the Quest 02 filenames. Name them exactly <code className="font-mono">0-current_working_directory</code>, <code className="font-mono">1-listit</code>, and <code className="font-mono">2-gouni_lab</code>.
          </li>
          <li>
            <strong>Forgot to push commits:</strong> Running scripts locally on your laptop does not update GitHub. Run <code className="font-mono">git status</code>, <code className="font-mono">git add .</code>, <code className="font-mono">git commit</code>, and <code className="font-mono">git push origin main</code> before clicking <strong>Run Checker</strong>.
          </li>
          <li>
            <strong>GitHub account not linked:</strong> Connect your GitHub account in <strong>My Profile</strong> first so the grader knows which GitHub username to inspect.
          </li>
        </ul>
      </div>
    </>
  );
}
