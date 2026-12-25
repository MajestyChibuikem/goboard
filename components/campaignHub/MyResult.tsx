import React, { useEffect, useState } from 'react';
import { Award } from 'lucide-react';
import type { Campaign } from '../../shared/campaigns';
import { formatPoints, type MyEntryResult } from '../../shared/campaignScores';
import { fetchMyEntryResult } from '../../services/xpClient';
import { cardCls, quietCls } from './teamStyles';

/** How the judges scored this student's entry. Shown once the campaign has ended. */
export function MyResult({ campaign }: { campaign: Campaign }) {
  const [state, setState] = useState<'loading' | 'failed' | { result: MyEntryResult | null }>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    setState('loading');
    fetchMyEntryResult(campaign.id).then(
      (result) => current && setState({ result }),
      () => current && setState('failed')
    );
    return () => {
      current = false;
    };
  }, [campaign.id, attempt]);

  if (state === 'loading') return <p className="text-xs text-neutral-500">Loading your scores...</p>;
  if (state === 'failed') {
    return (
      <div className={cardCls}>
        <p className="text-xs text-neutral-600 dark:text-neutral-400">Your scores couldn’t be loaded.</p>
        <button type="button" className={quietCls} onClick={() => setAttempt((n) => n + 1)}>
          Try again
        </button>
      </div>
    );
  }
  const { result } = state;
  // Campaigns judged without scores.
  if (!result) return null;

  return (
    <section className={cardCls}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="text-sm font-extrabold text-neutral-900 dark:text-white flex items-center gap-2">
          <Award className="w-4 h-4 text-emerald-500" /> Your scores
        </h4>
        <div className="text-sm font-extrabold text-neutral-900 dark:text-white">
          {formatPoints(result.total)} of {result.max}
        </div>
      </div>
      <p className="text-xs text-neutral-500">
        Other students can’t see this.{result.judges > 1 && ` It’s the average of ${result.judges} judges.`}
      </p>
      <ul className="space-y-3">
        {result.lines.map((line, i) => (
          <li key={i} className="space-y-1">
            <div className="flex justify-between gap-3 text-xs">
              <span className="min-w-0 break-words font-semibold text-neutral-700 dark:text-neutral-300">{line.label}</span>
              <span className="shrink-0 font-bold text-neutral-900 dark:text-white">
                {formatPoints(line.average)} of {line.max}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-neutral-200 dark:bg-neutral-800 overflow-hidden" aria-hidden="true">
              <div className="h-full rounded-full bg-emerald-600 dark:bg-emerald-500" style={{ width: `${line.max > 0 ? (line.average / line.max) * 100 : 0}%` }} />
            </div>
          </li>
        ))}
      </ul>
      {result.comments.length > 0 && (
        <div className="space-y-2 pt-1">
          <h5 className="text-xs font-bold text-neutral-700 dark:text-neutral-300">What the judges said</h5>
          {result.comments.map((comment, i) => (
            <p key={i} className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-950 text-xs text-neutral-600 dark:text-neutral-300 whitespace-pre-wrap break-words">
              {comment}
            </p>
          ))}
        </div>
      )}
    </section>
  );
}
