import React from 'react';
import { Check } from 'lucide-react';
import { Callout } from '../DocsBlocks';

/** The "faq" chapter of the docs (moved out of DocsPage.tsx unchanged). */
export function FaqChapter() {
  return (
    <>
      <div className="space-y-3">
        {[
          {
            q: 'Why hasn’t my XP updated immediately after completing an action?',
            a: 'XP events are recorded through an idempotent ledger (/api/xp-event with a client transaction fallback) to prevent duplicates. If your connection dropped mid-request, simply open or refresh My Profile — GoBoard automatically runs background milestone reconciliation on profile load, and admins can also trigger Reconcile XP from the Admin Dashboard.',
          },
          {
            q: 'Why do I see a "GitHub API rate limit reached" notice?',
            a: 'Unauthenticated requests to the GitHub API are limited by GitHub to 60 queries per hour per shared campus IP address. Connecting your GitHub account via OAuth in My Profile raises your personal limit to 5,000 requests per hour.',
          },
          {
            q: 'How does the project approval process work, and what if my project is stuck in the queue?',
            a: 'New project submissions enter the Admin Queue so moderators can verify that your GitHub repository is public and contains real source code. Reviews normally take 12 to 24 hours. While pending, you can still view and edit your project from your profile.',
          },
          {
            q: 'Can non-Computer Science students participate in GoBoard?',
            a: 'Yes! Students from every department at Godfrey Okoye University are welcome. Non-CS students regularly publish stories, poems, and essays in the Lit Club, collaborate as UI/UX designers in Duo teams for the Prayer Book Redesign Campaign, and test student apps.',
          },
          {
            q: 'How do I edit or delete my project once it has been submitted?',
            a: 'Open your project detail page while signed in as the author. Click the "Edit" button in the project header to update your description, tech stack, live demo URL, cover image, project stage, or contribution tags.',
          },
          {
            q: 'Can I submit a private GitHub repository?',
            a: 'No. GoBoard is built around open, verifiable proof of work. Both the project submission form and the Genesis Quest checker require a public GitHub repository so classmates, lecturers, and the automated grader can inspect the code.',
          },
          {
            q: 'Why was my Student ID card rejected?',
            a: 'IDs are rejected if the photo is blurry, cropped so your name or matriculation number is unreadable, or not an official Godfrey Okoye University Student ID card. Open Profile → Payday & Wallet to read the admin’s rejection note and click "Replace Student ID Photo".',
          },
          {
            q: 'How do I change my payout bank details?',
            a: 'Open My Profile → Payday & Wallet (/profile?tab=wallet), update your Bank Name, 10-digit Account Number, and Account Name under Step 3, and click "Save Bank Details".',
          },
          {
            q: 'How do I disconnect or switch my linked GitHub account?',
            a: 'Open My Profile, scroll to the GitHub Developer Card in the Overview tab, and click the "Unlink" button. You can then connect a different GitHub account.',
          },
          {
            q: 'My quest script works on my laptop, why did it fail the Quest Checker?',
            a: 'Check three common causes: (1) you forgot to run git push origin main after editing, (2) your script is missing #!/bin/bash on Line 1, or (3) you added a .sh extension to the filename instead of naming it 0-current_working_directory, 1-listit, or 2-gouni_lab.',
          },
          {
            q: 'How do I report a bug or suspected XP cheating?',
            a: 'Report bugs or suspicious leaderboard activity directly to the Office of the Software Director (Faculty of Computing) or open an issue on the GoBoard GitHub repository.',
          },
          {
            q: 'Which browsers and devices are supported?',
            a: 'GoBoard works on all modern mobile and desktop browsers, including Chrome, Safari (iOS & macOS), Edge, Firefox, and Brave, with full light and dark mode support.',
          },
        ].map((faq, i) => (
          <div
            key={i}
            className="p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/40 dark:bg-neutral-950/40"
          >
            <div className="font-bold text-xs sm:text-sm text-neutral-900 dark:text-white mb-1.5">
              {faq.q}
            </div>
            <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
              {faq.a}
            </p>
          </div>
        ))}
      </div>

      <Callout type="note" title="Still Stuck?">
        Contact the <strong>Software Director, Faculty of Computing (Godfrey Okoye University)</strong> or reach out to a student moderator on campus with your display name and GitHub repository URL.
      </Callout>
    </>
  );
}
