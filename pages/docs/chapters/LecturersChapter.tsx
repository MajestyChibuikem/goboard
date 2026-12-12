import React from 'react';

/** The "lecturers" chapter of the docs (moved out of DocsPage.tsx unchanged). */
export function LecturersChapter() {
  return (
    <>
      <p>
        GoBoard is designed to make coursework assessment, final-year project supervision, and departmental accreditation simpler and more transparent for lecturers in the Faculty of Computing and across Godfrey Okoye University.
      </p>

      <div className="space-y-4 my-4">
        <div className="p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40">
          <h3 className="text-sm font-bold text-neutral-900 dark:text-white mb-1">
            1. Requiring a GoBoard &amp; GitHub Link on Course Projects
          </h3>
          <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
            When assigning practical coursework or 400-level final-year projects, lecturers can ask students to include their <strong>GoBoard project URL</strong> (<code className="font-mono">goboard-psi.vercel.app/project/&lt;slug&gt;</code>) on their submission cover page. Because GoBoard enforces a valid public GitHub repository on every submission, this immediately eliminates broken flash drives and unrunnable zip archives.
          </p>
        </div>

        <div className="p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40">
          <h3 className="text-sm font-bold text-neutral-900 dark:text-white mb-1">
            2. Inspecting Individual Effort in Group Projects
          </h3>
          <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
            On any project page, lecturers can view the <strong>Contributors</strong> list (automatically matched to students&rsquo; GoBoard profiles) and switch the <strong>Build Journey</strong> timeline to <strong>Git Commits</strong>. This shows exact commit timestamps, commit messages, and which student authored each change — making it easy to distinguish students who built the software over several weeks from someone who uploaded a single bulk commit the night before defense.
          </p>
        </div>

        <div className="p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40">
          <h3 className="text-sm font-bold text-neutral-900 dark:text-white mb-1">
            3. Sponsoring a Departmental or Faculty Campaign
          </h3>
          <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
            Have a campus tool, lab utility, or departmental workflow that needs software or UI/UX design? Lecturers and HODs can partner with the Software Director to launch a dedicated Campaign brief on GoBoard where students compete to build the best solution.
          </p>
        </div>
      </div>
    </>
  );
}
