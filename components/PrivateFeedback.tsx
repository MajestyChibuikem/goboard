import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Lock, RefreshCw } from 'lucide-react';
import { getStudentFeedback } from '../services/geminiService';
import type { StudentFeedback } from '../shared/studentFeedback';

// Private feedback on a project (issue #98, part 2). Shown on the project page to its
// author and to admins only; the server refuses anyone else. It's written when the
// project is submitted or edited, so it's usually ready when the page opens.

export function PrivateFeedback({ projectId, viewer }: { projectId: string; viewer: 'author' | 'admin' }) {
  const [feedback, setFeedback] = useState<StudentFeedback | null>(null);
  const [stale, setStale] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await getStudentFeedback(projectId);
      setFeedback(result.feedback);
      setStale(result.stale);
    } catch (err: any) {
      setError(err?.message || "Feedback couldn't be loaded. Try again.");
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <section
      aria-label="Private feedback"
      className="rounded-2xl p-6 mb-10 border border-emerald-200/70 dark:border-emerald-900/50 bg-emerald-50/50 dark:bg-emerald-950/20"
    >
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="text-[13px] font-bold text-neutral-900 dark:text-white">
            {viewer === 'author' ? 'Feedback on your project' : "Feedback for the student"}
          </h3>
          <p className="mt-1 inline-flex items-center gap-1.5 text-[12px] text-neutral-500 dark:text-neutral-400">
            <Lock className="w-3 h-3" aria-hidden="true" />
            {viewer === 'author' ? 'Only you and GoBoard admins can see this.' : 'Only the author and admins can see this.'}
          </p>
        </div>
      </div>

      {loading && !feedback ? (
        <div className="space-y-2" aria-busy="true">
          <p className="text-[13px] text-neutral-500 dark:text-neutral-400">Reading your project…</p>
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-3 rounded bg-emerald-100/80 dark:bg-emerald-900/30 animate-pulse" style={{ width: `${85 - i * 20}%` }} />
          ))}
        </div>
      ) : error && !feedback ? (
        <p className="text-[13px] text-neutral-600 dark:text-neutral-300">
          {error}{' '}
          <button type="button" onClick={load} className="inline-flex items-center gap-1 font-semibold underline underline-offset-2 cursor-pointer">
            <RefreshCw className="w-3 h-3" /> Try again
          </button>
        </p>
      ) : feedback ? (
        <div className="space-y-4 animate-fade-up">
          <div>
            <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider mb-1">What works</div>
            <p className="text-[14px] text-neutral-700 dark:text-neutral-300 leading-relaxed">{feedback.strengths}</p>
          </div>
          <div>
            <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider mb-1">To make it stronger</div>
            <ol className="list-decimal pl-5 space-y-1.5 text-[14px] text-neutral-700 dark:text-neutral-300 leading-relaxed marker:text-neutral-400">
              {feedback.improvements.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ol>
          </div>
          <div className="flex items-start gap-2 bg-white/70 dark:bg-neutral-900/60 rounded-xl p-4 border border-emerald-100 dark:border-emerald-900/40">
            <ArrowRight className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <div>
              <div className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider mb-0.5">Next step</div>
              <p className="text-[14px] text-neutral-800 dark:text-neutral-200 leading-relaxed">{feedback.nextStep}</p>
            </div>
          </div>
          <p className="text-[11px] text-neutral-400 dark:text-neutral-500">
            {stale
              ? "Written for an earlier version of this project. New feedback couldn't be written just now."
              : 'Written by AI from your description and README. It can be wrong, so use your judgement. It updates when you edit the project.'}
          </p>
        </div>
      ) : null}
    </section>
  );
}
