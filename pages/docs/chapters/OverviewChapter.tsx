import React from 'react';

/** The "overview" chapter of the docs (moved out of DocsPage.tsx unchanged). */
export function OverviewChapter() {
  return (
    <>
      <p>
        <strong>GoBoard</strong> is the student engineering showcase, learning curriculum, and developer network for <strong>Godfrey Okoye University</strong>. Instead of letting coursework and personal software sit unseen on laptops after grading, GoBoard gives students a permanent, verifiable public portfolio backed by real GitHub repositories.
      </p>

      <div id="overview-pillars" className="grid grid-cols-1 sm:grid-cols-3 gap-4 my-6">
        <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-950/60 border border-neutral-200/80 dark:border-neutral-800">
          <div className="font-mono text-xs font-semibold text-neutral-400 mb-2">01 · PORTFOLIO</div>
          <div className="font-bold text-sm text-neutral-900 dark:text-white mb-1">
            Verified Proof of Work
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
            Every project links directly to a public GitHub repository, live demo, commit timeline, and contributor list.
          </p>
        </div>

        <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-950/60 border border-neutral-200/80 dark:border-neutral-800">
          <div className="font-mono text-xs font-semibold text-neutral-400 mb-2">02 · COLLABORATION</div>
          <div className="font-bold text-sm text-neutral-900 dark:text-white mb-1">
            Campus Open Source
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
            Mark projects as <em>Open to Contributions</em> and invite classmates to ship frontend, backend, UI/UX, or bug-fix pull requests.
          </p>
        </div>

        <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-950/60 border border-neutral-200/80 dark:border-neutral-800">
          <div className="font-mono text-xs font-semibold text-neutral-400 mb-2">03 · CURRICULUM</div>
          <div className="font-bold text-sm text-neutral-900 dark:text-white mb-1">
            Quests &amp; Campaigns
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
            Pass automated Git and Linux terminal quests, earn verified XP, and compete in real university software campaigns.
          </p>
        </div>
      </div>

      <div id="overview-competition" className="space-y-2 pt-2">
        <h3 className="text-base font-bold text-neutral-900 dark:text-white">
          Why GoBoard works: healthy competition
        </h3>
        <blockquote className="pl-4 border-l-2 border-neutral-900 dark:border-neutral-200 text-neutral-600 dark:text-neutral-300 italic bg-neutral-50/70 dark:bg-neutral-950/40 py-3 pr-4 rounded-r-xl">
          Students do their best work when they can see what their classmates are building. On GoBoard, projects, XP and ranks are public, so healthy competition and peer motivation push everyone past the minimum. You see someone ship a feature, you want to ship one too. Competition on GoBoard rewards effort that can be verified: real commits, real repositories, real merged pull requests.
        </blockquote>
      </div>

      <div id="overview-audience" className="space-y-3 pt-2">
        <h3 className="text-base font-bold text-neutral-900 dark:text-white">
          Who is GoBoard for?
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900">
            <div className="font-bold text-sm text-neutral-900 dark:text-white mb-1.5">
              Students
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
              Build a living engineering portfolio from 100 Level to graduation, learn Git and Linux through practical quests, collaborate with peers, and share a verified profile with employers.
            </p>
          </div>

          <div className="p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900">
            <div className="font-bold text-sm text-neutral-900 dark:text-white mb-1.5">
              Lecturers
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
              Inspect real commit histories and individual contribution breakdowns for course assignments and final-year projects without manually downloading zip archives.
            </p>
          </div>

          <div className="p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900">
            <div className="font-bold text-sm text-neutral-900 dark:text-white mb-1.5">
              Faculty &amp; University
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
              Maintain a public record of student innovation across Godfrey Okoye University and direct student talent toward real campus tools through sponsored campaigns.
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
