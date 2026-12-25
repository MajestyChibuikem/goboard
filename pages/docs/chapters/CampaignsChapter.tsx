import React from 'react';
import { XP_VALUES as CLIENT_XP_VALUES } from '../../../shared/xpRules';

/** The "campaigns" chapter of the docs (moved out of DocsPage.tsx unchanged). */
export function CampaignsChapter() {
  return (
    <>
      <p>
        <strong>Campaigns</strong> are time-boxed campus challenges that point student engineering and UI/UX talent at real Godfrey Okoye University needs. Each one has its own brief, rubric, dates and entry rules, shown in the Campaign Hub while it is open.
      </p>

      <div id="campaigns-prayerbook" className="p-5 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40 space-y-2 my-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
            Season 01 · Not open yet
          </span>
          <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
            +{CLIENT_XP_VALUES.CAMPAIGN_SUBMISSION_APPROVED} XP each on approval
          </span>
        </div>
        <h3 className="text-base font-bold text-neutral-900 dark:text-white">
          The GoUni Prayer Book Redesign
        </h3>
        <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
          Teams improve the GoUni Prayer Book web app that already exists: finding prayers, reading them, and using the app with a poor network. Every team needs at least one designer and one front-end developer, and finishes with a working web app. The dates and full rules appear in the Campaign Hub when it opens.
        </p>
      </div>

      <div id="campaigns-submission" className="space-y-2 pt-2">
        <h3 className="text-base font-bold text-neutral-900 dark:text-white">
          How to Join &amp; What to Submit
        </h3>
        <p className="text-xs text-neutral-600 dark:text-neutral-400">
          Each campaign sets its own rules, so check its page first. These are the things a campaign can ask for:
        </p>
        <ul className="list-disc list-inside space-y-1.5 text-xs text-neutral-600 dark:text-neutral-400">
          <li>
            <strong>Enough XP:</strong> usually 100. In a team, everyone needs it. Finishing onboarding, connecting GitHub and doing Genesis Quests 01 &amp; 02 gets you there.
          </li>
          <li>
            <strong>A qualifier:</strong> some team campaigns start with one. On the <strong>Your Team</strong> tab, choose a role, do the task for everyone and the one for your role, and send the links. An admin passes it or tells you what to fix, and you can send it again until the qualifier closes. Everyone who passes competes, in the role they passed in.
          </li>
          <li>
            <strong>Solo, duo or team:</strong> team campaigns need at least one designer and one front-end developer. Sign up on the <strong>Your Team</strong> tab with your role, then invite teammates by their GoBoard <code className="font-mono">@handle</code>. They choose whether to accept. When teams lock, unanswered invitations expire and an admin pairs up everyone without a complete team. After that, one person enters for the whole team.
          </li>
          <li>
            <strong>A public GitHub repository</strong> whose <code className="font-mono">README.md</code> explains your work (usually at least 80 words). Campaigns that improve an existing app accept a fork of it.
          </li>
          <li>
            <strong>A design link:</strong> Figma or Google Drive, open to anyone with the link.
          </li>
          <li>
            <strong>Your working app:</strong> an <code className="font-mono">https</code> link the judges can open.
          </li>
          <li>
            <strong>Your changes:</strong> some campaigns judge a limited number. One change is one user problem solved, in one pull request in your own repository. If you made more, choose your best ones.
          </li>
        </ul>
      </div>

      <div id="campaigns-rubric" className="space-y-2 pt-3">
        <h3 className="text-base font-bold text-neutral-900 dark:text-white">
          Judging
        </h3>
        <p className="text-xs text-neutral-600 dark:text-neutral-400">
          Every campaign shows its rubric, with the points for each part, before you enter. Student votes can be one of the parts.
        </p>
        <p className="text-xs text-neutral-600 dark:text-neutral-400">
          When entries close, admins score each approved entry on every part of the rubric. If several admins score it, their points are averaged, and nobody can score an entry they are on. The scores help them choose the winners. They stay private until the campaign ends. Then your team sees its own points and the judges&apos; comments on the Submissions tab of the Campaign Hub.
        </p>
        <p className="text-xs text-neutral-500">
          Note: Firestore security rules block everyone on an entry from voting for it.
        </p>
      </div>
    </>
  );
}
