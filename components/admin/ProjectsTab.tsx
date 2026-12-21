import React from 'react';
import { PROJECT_REJECTION_REASONS, getRejectionPreset } from '../../shared/rejectionReasons';
import { Project } from '../../types';
import { Button } from '../Button';
import {
  Check,
  X,
  Clock,
  Trash,
  RotateCcw,
} from 'lucide-react';
import { formatDate } from '../../services/utils';
import { STATUS_CONFIG } from '../../constants';
import { ModerationReport } from './ModerationReport';
import type { ProjectQueueState } from './useProjectQueue';
import { LoadError } from '../LoadError';

/** The "projects" tab of the admin page (moved out of AdminQueue.tsx unchanged). */
export function ProjectsTab({
  queue,
  onProjectClick,
}: {
  queue: ProjectQueueState;
  onProjectClick: (project: Project) => void;
}) {
  const {
    pendingProjects,
    queueStatus,
    queueError,
    retryQueue,
    processing,
    rejectId,
    setRejectId,
    rejectReason,
    setRejectReason,
    rejectCode,
    setRejectCode,
    setShowResetConfirm,
    handleApprove,
    handleReject,
    handleDelete,
  } = queue;

  return (
    <>
      {/* Wipes every project, vote and comment, so it only exists in local development. */}
      {import.meta.env.DEV && (
      <div className="mb-6 flex justify-end">
        <Button
          onClick={() => setShowResetConfirm(true)}
          size="sm"
          variant="outline"
          className="rounded-xl text-red-700 dark:text-red-400 border-red-300 dark:border-red-800 hover:bg-red-50 dark:hover:bg-red-950/30"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset Database
        </Button>
      </div>
      )}

      {queueStatus === 'loading' ? (
        <div className="space-y-4" aria-busy="true" aria-label="Loading the review queue">
          {[0, 1].map((i) => (
            <div key={i} className="h-40 rounded-2xl bg-neutral-100 dark:bg-neutral-800 animate-pulse" />
          ))}
        </div>
      ) : queueStatus === 'offline' ? (
        <LoadError
          title="You're offline"
          message="Projects waiting for review will show up here as soon as your connection is back."
        />
      ) : queueStatus === 'error' ? (
        <LoadError
          title="Couldn't load the review queue"
          message={queueError ?? 'Something went wrong loading this. Please try again.'}
          onRetry={retryQueue}
        />
      ) : pendingProjects.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800">
          <Clock className="w-10 h-10 text-neutral-200 dark:text-neutral-700 mx-auto mb-3" />
          <p className="text-[14px] font-medium text-neutral-900 dark:text-white mb-1">
            All caught up
          </p>
          <p className="text-[13px] text-neutral-400 dark:text-neutral-500">
            No pending project submissions to review.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {pendingProjects.map((project) => (
            <div
              key={project.id}
              className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden"
            >
              <div className="flex gap-4 p-5">
                <div
                  className="w-24 h-18 rounded-xl bg-neutral-100 dark:bg-neutral-800 overflow-hidden shrink-0 cursor-pointer"
                  onClick={() => onProjectClick(project)}
                >
                  <img
                    src={project.imageUrl || undefined}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-grow min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h3
                      className="text-[15px] font-semibold text-neutral-900 dark:text-white truncate cursor-pointer hover:text-gouni-primary dark:hover:text-blue-300 transition-colors"
                      onClick={() => onProjectClick(project)}
                    >
                      {project.title}
                    </h3>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                        STATUS_CONFIG[project.status].color
                      }`}
                    >
                      {STATUS_CONFIG[project.status].label}
                    </span>
                  </div>
                  <p className="text-[13px] text-neutral-500 dark:text-neutral-400 line-clamp-2 mb-2">
                    {project.description}
                  </p>
                  <div className="flex items-center gap-3 text-[12px] text-neutral-400 dark:text-neutral-500">
                    <span className="font-medium text-neutral-600 dark:text-neutral-300">
                      {project.displayName || project.studentName}
                    </span>
                    <span>{project.level}</span>
                    <span>{project.category}</span>
                    <span>{formatDate(project.datePosted)}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {project.techStack.map((t) => (
                      <span
                        key={t}
                        className="px-2 py-0.5 bg-neutral-50 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400 text-[11px] rounded-md border border-neutral-100 dark:border-neutral-700"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <ModerationReport
                projectId={project.id}
                onUseReason={(code) => {
                  setRejectId(project.id);
                  setRejectCode(code);
                }}
              />

              {rejectId === project.id && (
                <div className="px-5 pb-3">
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {PROJECT_REJECTION_REASONS.map((r) => (
                      <button
                        key={r.code}
                        type="button"
                        onClick={() => setRejectCode(rejectCode === r.code ? null : r.code)}
                        className={`px-2.5 py-1 rounded-lg text-xs border transition-colors ${
                          rejectCode === r.code
                            ? 'bg-red-600 border-red-600 text-white'
                            : 'border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:border-red-400'
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                  {getRejectionPreset(rejectCode)?.message && (
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-2">
                      {getRejectionPreset(rejectCode)?.message}
                    </p>
                  )}
                  <input
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder={rejectCode && rejectCode !== 'other' ? 'Add a note (optional)...' : 'Explain what needs to change...'}
                    className="w-full px-3 py-2 border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 rounded-xl text-sm mb-2"
                  />
                </div>
              )}

              <div className="flex items-center gap-2 px-5 py-3 bg-neutral-50 dark:bg-neutral-800/50 border-t border-neutral-100 dark:border-neutral-800">
                {rejectId === project.id ? (
                  <>
                    <Button
                      size="sm"
                      variant="primary"
                      className="rounded-xl bg-red-600 hover:bg-red-700"
                      onClick={() => handleReject(project.id)}
                      isLoading={processing === project.id}
                    >
                      Confirm Reject
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="rounded-xl"
                      onClick={() => {
                        setRejectId(null);
                        setRejectCode(null);
                        setRejectReason('');
                      }}
                    >
                      Cancel
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      size="sm"
                      variant="primary"
                      className="rounded-xl bg-emerald-600 hover:bg-emerald-700"
                      onClick={() => handleApprove(project)}
                      isLoading={processing === project.id}
                    >
                      <Check className="w-3.5 h-3.5" /> Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-xl text-red-600 dark:text-red-400 border-red-200 dark:border-red-800 hover:bg-red-50 dark:hover:bg-red-950/30"
                      onClick={() => setRejectId(project.id)}
                    >
                      <X className="w-3.5 h-3.5" /> Reject
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-xl text-red-700 dark:text-red-400 border-red-300 dark:border-red-800 hover:bg-red-50 dark:hover:bg-red-950/30"
                      onClick={() => handleDelete(project.id)}
                      isLoading={processing === project.id}
                    >
                      <Trash className="w-3.5 h-3.5" /> Delete
                    </Button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
