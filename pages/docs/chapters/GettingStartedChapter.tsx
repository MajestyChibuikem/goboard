import React from 'react';
import { XP_VALUES as CLIENT_XP_VALUES } from '../../../shared/xpRules';
import { Callout } from '../DocsBlocks';

/** The "getting-started" chapter of the docs (moved out of DocsPage.tsx unchanged). */
export function GettingStartedChapter() {
  return (
    <>
      <div id="setup-steps" className="space-y-3">
        <h3 className="text-base font-bold text-neutral-900 dark:text-white">
          Step-by-Step Account Setup
        </h3>
        <ol className="list-decimal list-inside space-y-2 text-xs sm:text-[13px]">
          <li>
            <strong>Sign in:</strong> Click <strong>Sign In</strong> and authenticate with your university email, Google account, or GitHub account.
          </li>
          <li>
            <strong>Complete Onboarding (+{CLIENT_XP_VALUES.ONBOARDING_COMPLETE} XP):</strong> Enter your display name, select your department and academic level (e.g. <code className="font-mono">200 Level</code>), and pick up to 5 technical interests on the welcome screen.
          </li>
          <li>
            <strong>Connect GitHub (+{CLIENT_XP_VALUES.GITHUB_CONNECT} XP):</strong> Open <strong>My Profile</strong> and link your GitHub account via OAuth (or username fallback). Connecting GitHub via OAuth also raises your GitHub API rate limit from <strong>60 to 5,000 requests per hour</strong>.
          </li>
          <li>
            <strong>Configure Payday &amp; Wallet:</strong> Switch to the <strong>Payday &amp; Wallet</strong> tab in your profile (<code className="font-mono">/profile?tab=wallet</code>) to upload your Godfrey Okoye University Student ID card and save your bank details.
          </li>
        </ol>
      </div>

      <div id="setup-verification" className="space-y-2 pt-2">
        <h3 className="text-base font-bold text-neutral-900 dark:text-white">
          Student ID Verification &amp; Bank Details
        </h3>
        <p>
          To protect academic integrity and prevent multi-account farming (&ldquo;smurfing&rdquo;), cash payouts at the end of a season require a verified Godfrey Okoye University Student ID card. You do <strong>not</strong> need ID verification to browse, submit projects, post in the Lit Club, or complete Genesis Quests.
        </p>
        <p>
          Your payout bank details (<strong>Bank Name</strong>, <strong>10-digit Account Number</strong>, and <strong>Account Name</strong>) are entered exclusively inside <strong>Profile → Payday &amp; Wallet</strong>. Never post your bank account number in project descriptions or comments.
        </p>
      </div>

      <div id="setup-statuses" className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
        {[
          {
            status: 'Not Uploaded (none)',
            desc: 'Default state for new accounts. You can use all learning and showcase features, but payouts are locked until an ID card is uploaded.',
          },
          {
            status: 'Pending Admin Review (pending)',
            desc: 'Your Student ID photo has been uploaded and is waiting in the admin verification queue.',
          },
          {
            status: 'Verified (verified)',
            desc: 'Approved by an admin. Your public profile displays a Verified badge and your wallet is eligible for Payday transfers.',
          },
          {
            status: 'Rejected (rejected)',
            desc: 'The uploaded image was blurry, expired, or did not match a valid GoUni ID. Read the rejection reason in your Wallet tab and click "Replace Student ID Photo".',
          },
        ].map((item) => (
          <div
            key={item.status}
            className="p-3.5 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40"
          >
            <div className="font-mono text-xs font-bold text-neutral-900 dark:text-white mb-1">
              {item.status}
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
              {item.desc}
            </p>
          </div>
        ))}
      </div>

      <Callout type="important" title="ID Card Privacy">
        Your uploaded Student ID card image is visible <strong>only to you and platform admins</strong> for verification. Other students only see a green <em>Verified</em> badge on your profile once approved.
      </Callout>
    </>
  );
}
