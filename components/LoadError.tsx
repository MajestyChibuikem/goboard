import React from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';

/** What a page shows when its data didn't load: why, and a way to try again. */
export function LoadError({
  title = "Couldn't load this",
  message,
  onRetry,
  compact = false,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  compact?: boolean;
}) {
  if (compact) {
    return (
      <div
        role="status"
        className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 px-4 py-2.5 text-[13px] text-amber-900 dark:text-amber-200"
      >
        <span>{message}</span>
        {onRetry && (
          <button type="button" onClick={onRetry} className="shrink-0 font-semibold underline underline-offset-2 cursor-pointer">
            Retry
          </button>
        )}
      </div>
    );
  }
  return (
    <div role="alert" className="max-w-md mx-auto text-center py-20 px-4">
      <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center">
        <WifiOff className="w-5 h-5 text-neutral-500 dark:text-neutral-400" aria-hidden="true" />
      </div>
      <h2 className="text-lg font-semibold text-neutral-900 dark:text-white mb-1.5">{title}</h2>
      <p className="text-sm text-neutral-500 dark:text-neutral-400 mb-6">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 hover:opacity-90 transition cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" aria-hidden="true" /> Try again
        </button>
      )}
    </div>
  );
}
