import React from 'react';
import { GitPullRequest, Globe } from 'lucide-react';
import type { CampaignSubmission } from '../../types';
import { ROLE_LABEL } from '../../shared/campaignTeams';

/** Who did what on a team entry. Nothing for solo and duo entries. */
export function EntryTeam({ entry }: { entry: CampaignSubmission }) {
  if (entry.members.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {entry.members.map((m) => (
        <li key={m.uid} className="px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 text-[11px] text-neutral-600 dark:text-neutral-300">
          <span className="font-semibold text-neutral-900 dark:text-white">{m.name}</span> · {ROLE_LABEL[m.role]}
        </li>
      ))}
    </ul>
  );
}

const linkCls =
  'px-2.5 py-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-xs font-bold inline-flex items-center gap-1';

/** The working app, when the campaign asked for it. */
export function EntryAppLink({ entry }: { entry: CampaignSubmission }) {
  if (!entry.appUrl) return null;
  return (
    <a href={entry.appUrl} target="_blank" rel="noopener noreferrer" className={linkCls}>
      <Globe className="w-3.5 h-3.5" /> Open app
    </a>
  );
}

/** The pull requests to judge, one per change. */
export function EntryChanges({ entry }: { entry: CampaignSubmission }) {
  if (entry.changeUrls.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-neutral-500">
      <GitPullRequest className="w-3.5 h-3.5" />
      <span>{entry.changeUrls.length} change{entry.changeUrls.length === 1 ? '' : 's'}:</span>
      {entry.changeUrls.map((url) => (
        <a
          key={url}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="font-mono font-semibold text-neutral-700 dark:text-neutral-300 hover:underline"
        >
          #{url.split('/').pop()}
        </a>
      ))}
    </div>
  );
}
