import React, { useEffect, useState } from 'react';
import { Check, Sparkles } from 'lucide-react';
import { getProjectGlance } from '../services/geminiService';
import { STATUS_CONFIG } from '../constants';
import type { ProjectStatus } from '../types';
import type { ProjectGlance as Glance } from '../shared/projectGlance';

// "At a glance" on a project page (issue #98, part 3): what the project is, how it's
// built and what it does, written by AI and kept neutral. The stage comes from the
// project's status, not the AI. Nothing shows until there's a summary, so a project
// without one looks the same as before.

export function ProjectGlance({ projectId, status, signedIn }: { projectId: string; status: ProjectStatus; signedIn: boolean }) {
  const [glance, setGlance] = useState<Glance | null>(null);
  const [stale, setStale] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setGlance(null);
    getProjectGlance(projectId)
      .then((result) => {
        if (cancelled || !result) return;
        setGlance(result.glance);
        setStale(result.stale);
      })
      .catch(() => {
        // No summary right now. The rest of the page doesn't depend on it.
      });
    return () => {
      cancelled = true;
    };
    // Signing in can get a missing summary written, so ask again then.
  }, [projectId, signedIn]);

  if (!glance) return null;
  const stage = STATUS_CONFIG[status];

  return (
    <section aria-label="At a glance" className="rounded-2xl p-6 mb-10 border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/40 animate-fade-up">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h3 className="flex items-center gap-2 text-[13px] font-bold text-neutral-900 dark:text-white">
          <Sparkles className="w-4 h-4 text-gouni-primary dark:text-blue-400" aria-hidden="true" />
          At a glance
        </h3>
        {stage && (
          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border dark:bg-neutral-900 dark:border-neutral-700 ${stage.color}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${stage.dot}`} aria-hidden="true" />
            <span className="sr-only">Stage: </span>
            {stage.label}
          </span>
        )}
      </div>

      <p className="text-[15px] text-neutral-800 dark:text-neutral-200 leading-relaxed">{glance.summary}</p>

      {glance.highlights.length > 0 && (
        <ul className="mt-4 space-y-1.5">
          {glance.highlights.map((item) => (
            <li key={item} className="flex items-start gap-2 text-[14px] text-neutral-700 dark:text-neutral-300">
              <Check className="w-4 h-4 mt-0.5 shrink-0 text-gouni-primary dark:text-blue-400" aria-hidden="true" />
              {item}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4">
        <div className="text-[11px] font-bold text-neutral-400 uppercase tracking-wider mb-1">How it's built</div>
        <p className="text-[14px] text-neutral-700 dark:text-neutral-300 leading-relaxed">{glance.builtWith}</p>
      </div>

      <p className="mt-4 text-[11px] text-neutral-400 dark:text-neutral-500">
        {stale
          ? 'Summarised by AI from an earlier version of this project.'
          : "Summarised by AI from the project's description and README."}
      </p>
    </section>
  );
}
