import React from 'react';
import { ACTIVE_QUESTS } from '../../shared/questsConfig';
import {
  CheckCircle2,
  AlertCircle,
  Lock,
  Unlock,
  ExternalLink,
  Github,
  Rocket,
  Compass,
  GitPullRequest,
  Terminal,
  BookOpen,
  Play,
  Loader2,
} from 'lucide-react';
import type { CampaignHub } from './useCampaignHub';

/** Part of the campaign window (moved out of CampaignHubModal.tsx unchanged). */
export function QuestsTab({ hub }: { hub: CampaignHub }) {
  const { checkingQuestId, completedQuests, connectingGitHub, handleConnectGitHub, handleRunChecker, isCampusScoutDone, isFirstShipDone, isForgeConnected, isOpenSourcePioneerDone, onClose, onOpenSubmitModal, projects, questCheckOutputs, scoutCount } = hub;

  return (
    <div className="space-y-8">
      {/* GitHub Connection Banner if not connected */}
      {!isForgeConnected && (
        <div className="p-4 rounded-2xl bg-neutral-900 text-white border border-neutral-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-emerald-400 shrink-0">
              <Github className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-bold">Connect GitHub to Enable the Auto-Grader</div>
              <div className="text-xs text-neutral-400">
                Our server inspects your public <code className="text-amber-300">GoQuests</code> repository to grade your scripts and award XP.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleConnectGitHub}
            disabled={connectingGitHub}
            className="px-4 py-2.5 rounded-xl bg-white text-neutral-950 font-bold text-xs hover:bg-neutral-200 transition flex items-center gap-2 shrink-0 cursor-pointer"
          >
            {connectingGitHub ? <Loader2 className="w-4 h-4 animate-spin" /> : <Github className="w-4 h-4" />}
            Connect GitHub
          </button>
        </div>
      )}

      {/* Active Technical Quest Chain */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base sm:text-lg font-extrabold text-neutral-900 dark:text-white flex items-center gap-2">
              <Terminal className="w-5 h-5 text-amber-500" />
              Active Technical Quest Chain
            </h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Main quests are graded live against your <code className="font-mono font-bold">GoQuests</code> repository; side quests check your GitHub activity.
            </p>
          </div>
          <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20">
            {ACTIVE_QUESTS.filter((q) => completedQuests.includes(q.id)).length} / {ACTIVE_QUESTS.length} Completed
          </span>
        </div>

        {ACTIVE_QUESTS.map((quest) => {
          const isCompleted = completedQuests.includes(quest.id);
          const isLocked =
            quest.prerequisiteQuestId !== null &&
            !completedQuests.includes(quest.prerequisiteQuestId);
          const checkOutput = questCheckOutputs[quest.id];
          const isChecking = checkingQuestId === quest.id;

          if (isLocked) {
            // Fog of War Locked Card
            return (
              <div
                key={quest.id}
                className="p-6 rounded-2xl bg-neutral-950 text-white border border-neutral-800 relative overflow-hidden"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-2 max-w-xl">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1">
                        <Lock className="w-3 h-3" /> {quest.numberLabel} • Fog of War
                      </span>
                      <span className="text-xs font-bold text-emerald-400">
                        +{quest.xpReward} XP
                      </span>
                    </div>
                    <h4 className="text-lg font-extrabold text-white">{quest.title}</h4>
                    <p className="text-xs text-neutral-400 leading-relaxed">
                      {quest.fogOfWarTeaser}
                    </p>
                  </div>
                  <div className="px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-neutral-400 flex items-center gap-2 shrink-0">
                    <Lock className="w-4 h-4 text-amber-400" />
                    Pass Quest 01 to Unlock
                  </div>
                </div>
              </div>
            );
          }

          // Unlocked Quest Card
          return (
            <div
              key={quest.id}
              className={`p-5 sm:p-6 rounded-2xl border transition space-y-5 ${
                isCompleted
                  ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-800/70'
                  : 'bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 shadow-xs'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-neutral-900 dark:bg-white text-white dark:text-neutral-950">
                      {quest.numberLabel}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                      +{quest.xpReward} XP
                    </span>
                    {quest.kind === 'github' && quest.actionUrl ? (
                      <a
                        href={quest.actionUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-700 dark:text-neutral-200 underline underline-offset-2"
                      >
                        <Github className="w-3 h-3" /> Open {quest.targetRepoName}
                      </a>
                    ) : (
                      <span className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400">
                        Repo: <strong>{quest.targetRepoName}</strong>
                      </span>
                    )}
                    {isCompleted && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Completed
                      </span>
                    )}
                  </div>
                  <h4 className="text-lg font-extrabold text-neutral-900 dark:text-white">
                    {quest.title}
                  </h4>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    {quest.overview}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleRunChecker(quest.id)}
                  disabled={isChecking}
                  className="px-4 py-2.5 rounded-xl bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 font-extrabold text-xs transition flex items-center justify-center gap-2 shrink-0 cursor-pointer shadow-sm disabled:opacity-60"
                >
                  {isChecking ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Checking GitHub...
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      {isCompleted ? 'Re-Run Checker' : 'Run Checker'}
                    </>
                  )}
                </button>
              </div>

              {/* Curated Learning Resources */}
              {quest.learningResources && quest.learningResources.length > 0 && (
                <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200/80 dark:border-neutral-800 space-y-2">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-amber-500" />
                    Recommended Study Materials (Read Before Coding)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {quest.learningResources.map((res) => (
                      <a
                        key={res.url}
                        href={res.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:border-amber-500/50 transition flex items-center justify-between gap-2 group"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-neutral-900 dark:text-white truncate group-hover:text-amber-600 dark:group-hover:text-amber-400">
                            {res.title}
                          </div>
                          <div className="text-[10px] text-neutral-500">{res.tag}</div>
                        </div>
                        <ExternalLink className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Tasks List */}
              <div className="space-y-2.5">
                {quest.tasks.map((task) => {
                  const taskResult = checkOutput?.results.find((r) => r.taskId === task.id);
                  return (
                    <div
                      key={task.id}
                      className="p-3.5 rounded-xl bg-neutral-50/80 dark:bg-neutral-950/70 border border-neutral-200/80 dark:border-neutral-800 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-neutral-200 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
                            {task.number}
                          </span>
                          <span className="text-xs font-bold text-neutral-900 dark:text-white">
                            {task.title}
                          </span>
                        </div>
                        <code className="text-[11px] font-mono px-2 py-0.5 rounded bg-neutral-900 text-amber-300">
                          {task.filePath}
                        </code>
                      </div>
                      <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                        {task.instructions}
                      </p>

                      {taskResult && (
                        <div
                          className={`p-2.5 rounded-lg text-xs font-mono flex items-start gap-2 ${
                            taskResult.passed
                              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                              : 'bg-red-500/10 text-red-700 dark:text-red-300 border border-red-500/30'
                          }`}
                        >
                          {taskResult.passed ? (
                            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-500" />
                          ) : (
                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
                          )}
                          <span>{taskResult.reason}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Starter Platform Checklist (No Deadline) */}
      <div className="space-y-3 pt-4 border-t border-neutral-200 dark:border-neutral-800">
        <div>
          <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
            Starter Platform Checklist (Always Open)
          </h3>
          <p className="text-xs text-neutral-500">
            General GoBoard milestones you can complete at your own pace.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/50 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Github className="w-5 h-5 text-neutral-700 dark:text-neutral-300" />
              <div>
                <div className="text-xs font-bold text-neutral-900 dark:text-white">Connect Your Forge</div>
                <div className="text-[11px] text-neutral-500">Link your GitHub account</div>
              </div>
            </div>
            {isForgeConnected ? (
              <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">✓ Linked</span>
            ) : (
              <button
                type="button"
                onClick={handleConnectGitHub}
                className="px-3 py-1.5 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 text-xs font-bold cursor-pointer"
              >
                Connect
              </button>
            )}
          </div>

          <div className="p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/50 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Rocket className="w-5 h-5 text-amber-500" />
              <div>
                <div className="text-xs font-bold text-neutral-900 dark:text-white">First Ship (+150 XP)</div>
                <div className="text-[11px] text-neutral-500">Submit your first project</div>
              </div>
            </div>
            {isFirstShipDone ? (
              <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">✓ Shipped</span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onOpenSubmitModal) onOpenSubmitModal();
                }}
                className="px-3 py-1.5 rounded-lg bg-amber-500 text-neutral-950 text-xs font-bold cursor-pointer"
              >
                Ship
              </button>
            )}
          </div>

          <div className="p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/50 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Compass className="w-5 h-5 text-blue-500" />
              <div>
                <div className="text-xs font-bold text-neutral-900 dark:text-white">Campus Scout</div>
                <div className="text-[11px] text-neutral-500">Upvote 3 student projects ({scoutCount}/3)</div>
              </div>
            </div>
            <span className="text-xs font-bold text-neutral-500">
              {isCampusScoutDone ? '✓ Done' : `${scoutCount}/3`}
            </span>
          </div>

          <div className="p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/50 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <GitPullRequest className="w-5 h-5 text-purple-500" />
              <div>
                <div className="text-xs font-bold text-neutral-900 dark:text-white">Open Source Pioneer</div>
                <div className="text-[11px] text-neutral-500">Mark a project Open to PRs</div>
              </div>
            </div>
            <span className="text-xs font-bold text-neutral-500">
              {isOpenSourcePioneerDone ? '✓ Active' : 'Pending'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
