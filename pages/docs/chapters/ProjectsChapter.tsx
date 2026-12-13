import React from 'react';
import { XP_VALUES as CLIENT_XP_VALUES } from '../../../shared/xpRules';
import { CONTRIBUTION_AREAS } from '../../../constants';
import { Callout } from '../DocsBlocks';

/** The "projects" chapter of the docs (moved out of DocsPage.tsx unchanged). */
export function ProjectsChapter() {
  return (
    <>
      <div id="projects-walkthrough" className="space-y-3">
        <h3 className="text-base font-bold text-neutral-900 dark:text-white">
          Walkthrough: Publishing a Project
        </h3>
        <ol className="list-decimal list-inside space-y-2.5 text-xs sm:text-[13px]">
          <li>
            <strong>Click Submit Project:</strong> Use the <strong>Submit Project</strong> button in the navigation bar.
          </li>
          <li>
            <strong>Import from GitHub (Optional Fast Path):</strong> If your GitHub account is connected, pick any of your public repositories from the dropdown or paste a repo URL. GoBoard automatically pulls your repository title, <code className="font-mono">README.md</code> summary, detected programming languages, topics, and deployed homepage URL.
          </li>
          <li>
            <strong>Complete Required Details:</strong> Verify or enter your <strong>Project Title</strong> (must be unique on GoBoard), <strong>Academic Level</strong>, <strong>Category</strong>, <strong>Description</strong>, comma-separated <strong>Tech Stack</strong>, and <strong>Public GitHub Repository URL</strong>. Optionally add a <strong>Live Demo URL</strong> and upload a <strong>Cover Image</strong> (up to 5 MB).
          </li>
          <li>
            <strong>Configure Open-Source Collaboration:</strong> Toggle <strong>Open to Contributions</strong> if you want classmates to help build your project, then select the areas where you need support ({CONTRIBUTION_AREAS.join(', ')}) and add an optional note for contributors.
          </li>
          <li>
            <strong>Earn XP on approval:</strong> Project XP is paid when an admin approves your project. Your first approved project earns <strong>+{CLIENT_XP_VALUES.SUBMIT_PROJECT + CLIENT_XP_VALUES.FIRST_PROJECT + CLIENT_XP_VALUES.PROJECT_APPROVED} XP</strong> (+{CLIENT_XP_VALUES.SUBMIT_PROJECT} XP submission, +{CLIENT_XP_VALUES.FIRST_PROJECT} XP first-project bonus and +{CLIENT_XP_VALUES.PROJECT_APPROVED} XP approval). Every later approved project earns <strong>+{CLIENT_XP_VALUES.SUBMIT_PROJECT + CLIENT_XP_VALUES.PROJECT_APPROVED} XP</strong>. Rejected projects earn nothing until they're fixed and approved.
          </li>
          <li>
            <strong>Admin Review &amp; Build Journey:</strong> Your project enters the admin review queue (typically reviewed within 12 to 24 hours). Approval awards another <strong>+{CLIENT_XP_VALUES.PROJECT_APPROVED} XP</strong>. Once live, open your project page anytime to edit details, sync GitHub metadata, advance your project stage (<em>Idea → Building → Beta → Launched</em>), or post Build Journey milestones.
          </li>
        </ol>
      </div>

      <div id="projects-rejection" className="space-y-2 pt-2">
        <h3 className="text-base font-bold text-neutral-900 dark:text-white">
          What Gets Rejected in Review
        </h3>
        <ul className="list-disc list-inside space-y-1.5 text-xs text-neutral-600 dark:text-neutral-400">
          <li>
            <strong>Broken, private, or empty GitHub repositories:</strong> Your repository URL must be publicly reachable and contain actual source files rather than an empty initial commit.
          </li>
          <li>
            <strong>Plagiarized or uncredited forks:</strong> Submitting someone else&rsquo;s repository as your own work without substantial original commits will be rejected.
          </li>
          <li>
            <strong>Placeholder or spam descriptions:</strong> Titles or descriptions consisting of random characters or single-word placeholders.
          </li>
          <li>
            <strong>Inappropriate content or exposed secrets:</strong> Projects containing offensive material or committed API keys/passwords.
          </li>
        </ul>
      </div>

      <div id="projects-gemini" className="space-y-2 pt-2">
        <h3 className="text-base font-bold text-neutral-900 dark:text-white">
          AI Project Insight &amp; Drafts
        </h3>
        <p>
          Every project detail page includes an on-demand <strong>AI Project Insight</strong> (<code className="font-mono">/api/insight</code>). Clicking <strong>Generate</strong> analyzes the project&rsquo;s title, description, category, and tech stack to return three structured sections. An insight is written once per project and saved, so it costs a model call only the first time (or after the project&rsquo;s title, description or tech stack changes); after that the saved copy shows as soon as anyone, signed in or not, opens the project. If the project has changed since, the saved copy is marked as written for an earlier version, with a <strong>Refresh</strong> button. Writing a new one needs a signed-in account and is rate-limited. The submission form also has <strong>Draft with AI</strong>: click it and the server reads your linked repo&rsquo;s README and proposes a description and a longer summary. Both are yours to edit before you submit, the summary is optional, and nothing is drafted until you ask. AI calls run on Groq; Gemini is used only when the deployment sets <code className="font-mono">AI_PROVIDER=gemini</code>.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-950/60 border border-neutral-200/80 dark:border-neutral-800">
            <div className="font-bold text-xs text-neutral-900 dark:text-white mb-1">1. Technical Review</div>
            <p className="text-xs text-neutral-500">Evaluates the architecture and stack choices for the problem domain.</p>
          </div>
          <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-950/60 border border-neutral-200/80 dark:border-neutral-800">
            <div className="font-bold text-xs text-neutral-900 dark:text-white mb-1">2. Potential Impact</div>
            <p className="text-xs text-neutral-500">Highlights how the project benefits students, faculty, or real users.</p>
          </div>
          <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-950/60 border border-neutral-200/80 dark:border-neutral-800">
            <div className="font-bold text-xs text-neutral-900 dark:text-white mb-1">3. Growth Suggestion</div>
            <p className="text-xs text-neutral-500">Recommends a concrete next technical step or improvement.</p>
          </div>
        </div>
        <Callout type="note" title="Advisory Feedback, Not a Grade">
          AI insights and drafts are advisory feedback to help you improve your project presentation and roadmap. They do not affect your XP, rank, or lecturer grading.
        </Callout>
      </div>
    </>
  );
}
