import React from 'react';
import { CampaignConfig } from '../../types';
import { Button } from '../Button';
import {
  X,
  Clock,
  FileText,
  Trophy,
  Zap,
  Search,
  Lock,
} from 'lucide-react';
import type { ExamPapersState } from './useExamPapers';
import type { LightboxState } from './useLightbox';

/** The "exam-papers" tab of the admin page (moved out of AdminQueue.tsx unchanged). */
export function ExamPapersTab({
  papers,
  campaignConfig,
  openLightbox,
}: {
  papers: ExamPapersState;
  campaignConfig: CampaignConfig;
  openLightbox: LightboxState['openLightbox'];
}) {
  const {
    paperFilter,
    setPaperFilter,
    paperSearch,
    setPaperSearch,
    paperProcessingId,
    paperRejectId,
    setPaperRejectId,
    paperRejectReason,
    setPaperRejectReason,
    courseGroups,
    handleSelectWinner,
    handleRejectPaper,
  } = papers;

  return (
    <div className="space-y-6">
      {/* Controls bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200/80 dark:border-neutral-800">
        <div className="relative flex-grow max-w-md">
          <Search className="w-4 h-4 text-neutral-400 dark:text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={paperSearch}
            onChange={(e) => setPaperSearch(e.target.value)}
            placeholder="Filter by course code, title, or student name..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div className="flex items-center gap-1 bg-neutral-100 dark:bg-neutral-800 p-1 rounded-xl w-fit">
          {(
            [
              { id: 'pending', label: 'Needs Winner Review' },
              { id: 'decided', label: 'Collected / Decided' },
              { id: 'all', label: 'All Courses' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              onClick={() => setPaperFilter(f.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                paperFilter === f.id
                  ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white shadow-2xs'
                  : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {courseGroups.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800">
          <FileText className="w-10 h-10 text-neutral-200 dark:text-neutral-700 mx-auto mb-3" />
          <p className="text-[14px] font-medium text-neutral-900 dark:text-white mb-1">
            No exam paper courses in this view
          </p>
          <p className="text-[13px] text-neutral-400 dark:text-neutral-500">
            When students upload exam question papers, they will appear
            grouped by course code here for 5-slot comparison.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {courseGroups.map((group) => (
            <div
              key={group.courseCode}
              className="bg-white dark:bg-neutral-900 rounded-3xl border border-neutral-200 dark:border-neutral-800 overflow-hidden shadow-2xs"
            >
              {/* Course Group Header */}
              <div className="px-6 py-4 bg-neutral-900 dark:bg-neutral-950 text-white flex flex-wrap items-center justify-between gap-3 border-b border-transparent dark:border-neutral-800">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-base font-black tracking-tight text-amber-400">
                      {group.courseCode}
                    </span>
                    <span className="text-sm font-bold text-white">
                      {group.courseTitle}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-md bg-white/10 text-xs font-semibold text-neutral-200">
                      {group.level}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-400 mt-0.5">
                    Compare candidates below by{' '}
                    <strong className="text-neutral-200">
                      1) Upload Timestamp
                    </strong>{' '}
                    and{' '}
                    <strong className="text-neutral-200">
                      2) Lighting & Readability
                    </strong>
                    . Selecting 1 winner awards +{campaignConfig.rewardPerPaper}{' '}
                    GC and closes remaining slots.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {group.hasWinner ? (
                    <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 flex items-center gap-1.5">
                      <Trophy className="w-3.5 h-3.5 text-emerald-400" />
                      Winner Chosen
                    </span>
                  ) : (
                    <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-amber-400/20 text-amber-300 border border-amber-400/30">
                      {group.submissions.length} /{' '}
                      {campaignConfig.maxSubmissionsPerCourse || 5}{' '}
                      Submissions
                    </span>
                  )}
                </div>
              </div>

              {/* Side-by-side Candidate Cards */}
              <div className="p-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {group.submissions.map((paper, idx) => {
                  const isEarliest = idx === 0;
                  return (
                    <div
                      key={paper.id}
                      className={`rounded-2xl border p-4 flex flex-col justify-between gap-4 transition ${
                        paper.status === 'approved'
                          ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-800 ring-2 ring-emerald-500/20'
                          : paper.status === 'pending'
                          ? 'bg-white dark:bg-neutral-800/70 border-neutral-200 dark:border-neutral-700'
                          : 'bg-neutral-50/70 dark:bg-neutral-900/60 border-neutral-200 dark:border-neutral-800 opacity-75'
                      }`}
                    >
                      <div className="space-y-3">
                        {/* Candidate Header: Slot, Timestamp & Earliest Badge */}
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="px-2 py-0.5 rounded-md bg-neutral-900 dark:bg-neutral-700 text-white text-[11px] font-extrabold">
                                Slot #{paper.slotNumber || idx + 1}
                              </span>
                              {isEarliest && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 text-[10px] font-extrabold">
                                  <Zap className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                                  Fastest Upload
                                </span>
                              )}
                            </div>
                            <div className="text-sm font-bold text-neutral-900 dark:text-white mt-1.5">
                              {paper.displayName}
                            </div>
                            <div className="text-[11px] text-neutral-500 dark:text-neutral-400 flex items-center gap-1 mt-0.5">
                              <Clock className="w-3 h-3 text-neutral-400 dark:text-neutral-500" />
                              {new Date(paper.createdAt).toLocaleDateString()}{' '}
                              at{' '}
                              <strong className="text-neutral-700 dark:text-neutral-300">
                                {new Date(
                                  paper.createdAt
                                ).toLocaleTimeString()}
                              </strong>
                            </div>
                          </div>

                          {/* Status Pill */}
                          {paper.status === 'approved' && (
                            <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 flex items-center gap-1">
                            <Trophy className="w-3 h-3" />
                            Winner
                          </span>
                        )}
                        {paper.status === 'not_selected' && (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-neutral-200 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-300 flex items-center gap-1">
                            <Lock className="w-3 h-3" />
                            Closed
                          </span>
                        )}
                        {paper.status === 'rejected' && (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-400">
                            Rejected
                          </span>
                        )}
                      </div>

                      {/* Page Thumbnails (Click to inspect lighting & readability) */}
                      <div>
                        <div className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider mb-1.5">
                          {paper.imageUrls.length} Page
                          {paper.imageUrls.length !== 1 ? 's' : ''} — Click
                          to Inspect Readability
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          {paper.imageUrls.map((url, pageIdx) => (
                            <button
                              type="button"
                              key={pageIdx}
                              onClick={() =>
                                openLightbox(
                                  paper.imageUrls,
                                  pageIdx,
                                  `${paper.courseCode} • ${paper.displayName} (Slot #${paper.slotNumber}) — Page ${pageIdx + 1} of ${paper.imageUrls.length}`
                                )
                              }
                              className="relative aspect-[3/4] rounded-xl overflow-hidden border border-neutral-200 dark:border-neutral-700 group bg-neutral-100 dark:bg-neutral-800 cursor-pointer"
                            >
                              <img
                                src={url}
                                alt={`Page ${pageIdx + 1}`}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                              />
                              <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/75 text-white text-[9px] font-extrabold">
                                P{pageIdx + 1}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>

                      {paper.rejectionReason && (
                        <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-800 dark:text-red-300">
                          <strong>Rejection note:</strong>{' '}
                          {paper.rejectionReason}
                        </div>
                      )}
                    </div>

                    {/* Candidate Action Buttons */}
                    {paper.status === 'pending' && !group.hasWinner && (
                      <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 space-y-2">
                        {paperRejectId === paper.id ? (
                          <div className="space-y-2">
                            <input
                              type="text"
                              value={paperRejectReason}
                              onChange={(e) =>
                                setPaperRejectReason(e.target.value)
                              }
                              placeholder="Reason (e.g. Page 2 is blurry, bad lighting)..."
                              className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 text-xs"
                            />
                            <div className="flex items-center gap-2">
                              <Button
                                size="sm"
                                variant="primary"
                                className="rounded-xl bg-red-600 hover:bg-red-700 text-xs flex-1"
                                onClick={() => handleRejectPaper(paper)}
                                isLoading={paperProcessingId === paper.id}
                              >
                                Confirm Reject & Reopen Slot
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="rounded-xl text-xs"
                                onClick={() => {
                                  setPaperRejectId(null);
                                  setPaperRejectReason('');
                                }}
                              >
                                Cancel
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <Button
                              size="sm"
                              variant="primary"
                              className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs flex-1"
                              onClick={() => handleSelectWinner(paper)}
                              isLoading={paperProcessingId === paper.id}
                            >
                              <Trophy className="w-3.5 h-3.5" />
                              Pick Winner (+
                              {campaignConfig.rewardPerPaper} GC)
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="rounded-xl text-red-600 dark:text-red-400 border-red-200 dark:border-red-800 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs"
                              onClick={() => setPaperRejectId(paper.id)}
                            >
                              <X className="w-3.5 h-3.5" />
                              Reject
                            </Button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    )}
  </div>
  );
}
