import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, RefreshCw, ShieldAlert, XCircle } from 'lucide-react';
import { getModerationReport } from '../../services/geminiService';
import { getRejectionPreset } from '../../shared/rejectionReasons';
import type { CheckLevel, Concern, Decision, ModerationReport as Report } from '../../shared/moderationReport';

// The moderation report for one pending project (issue #98): facts from plain code
// first, then the AI's view, then a suggestion. It advises; the admin decides.

const DECISION: Record<Decision, { label: string; className: string }> = {
  approve: {
    label: 'Suggested: approve',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900',
  },
  changes: {
    label: 'Suggested: ask for changes',
    className: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900',
  },
  reject: {
    label: 'Suggested: reject',
    className: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900',
  },
};

const INCOMPLETE = {
  label: 'Checks incomplete',
  className: 'bg-neutral-100 text-neutral-600 border-neutral-200 dark:bg-neutral-800 dark:text-neutral-300 dark:border-neutral-700',
};

const CHECK_ICON: Record<CheckLevel, React.ReactNode> = {
  pass: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-label="Passed" />,
  warn: <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-label="Warning" />,
  fail: <XCircle className="w-3.5 h-3.5 text-red-600 dark:text-red-400" aria-label="Problem" />,
  info: <Info className="w-3.5 h-3.5 text-neutral-400" aria-label="Note" />,
};

const CONCERN: Record<Concern, { label: string; className: string }> = {
  ok: { label: 'OK', className: 'text-emerald-700 dark:text-emerald-300' },
  concern: { label: 'Concern', className: 'text-red-700 dark:text-red-300' },
  unclear: { label: 'Unclear', className: 'text-amber-700 dark:text-amber-300' },
};

function timeAgo(iso: string): string {
  const t = new Date(iso).getTime();
  if (!iso || Number.isNaN(t)) return '';
  const mins = Math.round((Date.now() - t) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  return new Date(iso).toLocaleDateString();
}

export function ModerationReport({
  projectId,
  onUseReason,
}: {
  projectId: string;
  /** Opens the reject form with this reason picked. */
  onUseReason: (code: string) => void;
}) {
  const [report, setReport] = useState<Report | null>(null);
  const [stale, setStale] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (refresh: boolean) => {
      setLoading(true);
      setError(null);
      try {
        const result = await getModerationReport(projectId, refresh);
        setReport(result.report);
        setStale(result.stale);
      } catch (err: any) {
        setError(err?.message || "The checks couldn't run. Try again.");
      } finally {
        setLoading(false);
      }
    },
    [projectId]
  );

  useEffect(() => {
    load(false);
  }, [load]);

  // An "approve" with checks missing only means nothing was found.
  const decision = !report
    ? null
    : report.suggestion.incomplete && report.suggestion.decision === 'approve'
      ? INCOMPLETE
      : DECISION[report.suggestion.decision];

  return (
    <section
      aria-label="Moderation report"
      className="mx-5 mb-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-800/30 px-4 py-3"
    >
      <div className="flex flex-wrap items-center gap-2 mb-2">
        <h4 className="text-[12px] font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
          Moderation report
        </h4>
        {decision && (
          <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${decision.className}`}>
            {decision.label}
          </span>
        )}
        <button
          type="button"
          onClick={() => load(true)}
          disabled={loading}
          className="ml-auto inline-flex items-center gap-1 text-[11px] font-medium text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-100 disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
          {loading ? 'Checking…' : 'Re-run'}
        </button>
      </div>

      {loading && !report ? (
        <div className="space-y-1.5" aria-busy="true">
          <p className="text-[12px] text-neutral-500 dark:text-neutral-400">Checking the repository and links…</p>
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-3 rounded bg-neutral-200/70 dark:bg-neutral-700/60 animate-pulse" style={{ width: `${70 - i * 15}%` }} />
          ))}
        </div>
      ) : error && !report ? (
        <p className="text-[12px] text-red-600 dark:text-red-400">
          {error}{' '}
          <button type="button" onClick={() => load(false)} className="underline underline-offset-2 font-semibold cursor-pointer">
            Try again
          </button>
        </p>
      ) : report ? (
        <div className="space-y-3">
          {error && <p className="text-[12px] text-red-600 dark:text-red-400">{error}</p>}
          {stale && (
            <p className="text-[12px] text-amber-700 dark:text-amber-300">
              This report is for an earlier version of the project; a new one couldn't be written just now.
            </p>
          )}

          {/* Facts first */}
          <ul className="space-y-1">
            {report.checks.map((c) => (
              <li key={c.id} className="flex items-start gap-2 text-[12.5px] text-neutral-700 dark:text-neutral-300">
                <span className="mt-0.5 shrink-0">{CHECK_ICON[c.level]}</span>
                <span>{c.text}</span>
              </li>
            ))}
          </ul>

          {/* Then the AI's view */}
          {report.ai ? (
            <div className="border-t border-neutral-200 dark:border-neutral-800 pt-2.5 space-y-1.5">
              {report.ai.summary && (
                <p className="text-[12.5px] text-neutral-600 dark:text-neutral-400">{report.ai.summary}</p>
              )}
              {report.ai.instructionsInRepo && (
                <p className="flex items-start gap-1.5 text-[12.5px] font-medium text-red-700 dark:text-red-300">
                  <ShieldAlert className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  The submission contains text aimed at an AI reviewer. Read it yourself; don't rely on the view below.
                </p>
              )}
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[12.5px]">
                {(
                  [
                    ['Safety', report.ai.safety, report.ai.safetyNote],
                    ['Honesty', report.ai.honesty, report.ai.honestyNote],
                    ['Quality', report.ai.quality, report.ai.qualityNote],
                  ] as const
                ).map(([label, rating, note]) => (
                  <React.Fragment key={label}>
                    <dt className="text-neutral-500 dark:text-neutral-400">{label}</dt>
                    <dd className="text-neutral-700 dark:text-neutral-300">
                      <span className={`font-semibold ${CONCERN[rating].className}`}>{CONCERN[rating].label}</span>
                      {note && <span>: {note}</span>}
                    </dd>
                  </React.Fragment>
                ))}
              </dl>
            </div>
          ) : null}

          {report.suggestion.notes.map((n) => (
            <p key={n} className="text-[12px] text-amber-700 dark:text-amber-300">
              {n}
            </p>
          ))}

          {/* Then the suggestion's reasons, one click from the reject form */}
          {report.suggestion.reasonCodes.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-neutral-500 dark:text-neutral-400">Use a reason:</span>
              {report.suggestion.reasonCodes.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => onUseReason(code)}
                  className="px-2 py-0.5 rounded-lg text-[11px] border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:border-red-400 hover:text-red-700 dark:hover:text-red-300 cursor-pointer"
                >
                  {getRejectionPreset(code)?.label || code}
                </button>
              ))}
            </div>
          )}

          <p className="text-[11px] text-neutral-400 dark:text-neutral-500">
            Checks run automatically{report.model ? `, AI view by ${report.model}` : ''}. Advice only: you decide.
            {report.generatedAt && ` Written ${timeAgo(report.generatedAt)}.`}
          </p>
        </div>
      ) : null}
    </section>
  );
}
