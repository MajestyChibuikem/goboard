import React from 'react';
import { Button } from '../Button';
import {
  Check,
  X,
  Clock,
  Trash,
} from 'lucide-react';
import { formatDate } from '../../services/utils';
import type { WritingQueueState } from './useWritingQueue';

/** The "literature" tab of the admin page (moved out of AdminQueue.tsx unchanged). */
export function LiteratureTab({ writings }: { writings: WritingQueueState }) {
  const {
    pendingWritings,
    litProcessing,
    litRejectId,
    setLitRejectId,
    litRejectReason,
    setLitRejectReason,
    handleApproveWriting,
    handleRejectWriting,
    handleDeleteWriting,
  } = writings;

  return (
    <>
      {pendingWritings.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800">
          <Clock className="w-10 h-10 text-neutral-200 dark:text-neutral-700 mx-auto mb-3" />
          <p className="text-[14px] font-medium text-neutral-900 dark:text-white mb-1">
            All caught up
          </p>
          <p className="text-[13px] text-neutral-400 dark:text-neutral-500">
            No pending writing submissions to review.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {pendingWritings.map((writing) => (
            <div
              key={writing.id}
              className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden"
            >
              <div className="p-5">
                <div className="flex items-center gap-2 mb-2">
                  <h3 className="text-[15px] font-semibold text-neutral-900 dark:text-white truncate">
                    {writing.title}
                  </h3>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/60 capitalize">
                    {writing.genre.replace('-', ' ')}
                  </span>
                </div>
                <p className="text-[13px] text-neutral-500 dark:text-neutral-400 line-clamp-3 mb-2 font-serif whitespace-pre-line">
                  {writing.body}
                </p>
                <div className="flex items-center gap-3 text-[12px] text-neutral-400 dark:text-neutral-500">
                  <span className="font-medium text-neutral-600 dark:text-neutral-300">
                    {writing.displayName || 'Student'}
                  </span>
                  <span>
                    {writing.body.split(/\s+/).filter(Boolean).length} words
                  </span>
                  <span>{formatDate(writing.datePosted)}</span>
                </div>
              </div>

              {litRejectId === writing.id && (
                <div className="px-5 pb-3">
                  <input
                    value={litRejectReason}
                    onChange={(e) => setLitRejectReason(e.target.value)}
                    placeholder="Reason for rejection (optional)..."
                    className="w-full px-3 py-2 border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 rounded-xl text-sm mb-2"
                  />
                </div>
              )}

              <div className="flex items-center gap-2 px-5 py-3 bg-neutral-50 dark:bg-neutral-800/50 border-t border-neutral-100 dark:border-neutral-800">
                {litRejectId === writing.id ? (
                  <>
                    <Button
                      size="sm"
                      variant="primary"
                      className="rounded-xl bg-red-600 hover:bg-red-700"
                      onClick={() => handleRejectWriting(writing.id)}
                      isLoading={litProcessing === writing.id}
                    >
                      Confirm Reject
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="rounded-xl"
                      onClick={() => setLitRejectId(null)}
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
                      onClick={() => handleApproveWriting(writing)}
                      isLoading={litProcessing === writing.id}
                    >
                      <Check className="w-3.5 h-3.5" /> Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-xl text-red-600 dark:text-red-400 border-red-200 dark:border-red-800 hover:bg-red-50 dark:hover:bg-red-950/30"
                      onClick={() => setLitRejectId(writing.id)}
                    >
                      <X className="w-3.5 h-3.5" /> Reject
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-xl text-red-700 dark:text-red-400 border-red-300 dark:border-red-800 hover:bg-red-50 dark:hover:bg-red-950/30"
                      onClick={() => handleDeleteWriting(writing.id)}
                      isLoading={litProcessing === writing.id}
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
