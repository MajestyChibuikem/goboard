import React from 'react';

/** The "privacy" chapter of the docs (moved out of DocsPage.tsx unchanged). */
export function PrivacyChapter() {
  return (
    <>
      <p>
        GoBoard collects only the information needed to display your student portfolio, verify academic identity, and process seasonal payouts.
      </p>

      <p>
        To count visits for the public <a href="/stats" className="underline">Stats</a> page, GoBoard uses its own tracker, not a third-party analytics service: each browser tab gets a random ID that is never linked to your account, and only daily totals (page views, time on site, busy hours, most-visited page types) are kept. No IP addresses or device details are stored, and if your browser sends Do Not Track or Global Privacy Control, you are not counted at all.
      </p>

      <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800 my-4">
        <table className="w-full text-left text-xs">
          <thead className="bg-neutral-50 dark:bg-neutral-950 text-neutral-600 dark:text-neutral-400 font-mono uppercase tracking-wider text-[11px] border-b border-neutral-200 dark:border-neutral-800">
            <tr>
              <th className="py-3 px-4">Data Category</th>
              <th className="py-3 px-4">Examples</th>
              <th className="py-3 px-4">Who Can View It</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200/70 dark:divide-neutral-800">
            <tr>
              <td className="py-2.5 px-4 font-semibold text-neutral-900 dark:text-white">Public Builder Profile</td>
              <td className="py-2.5 px-4">Display name, department, level, bio, XP, rank, public GitHub username &amp; stats, Verified badge</td>
              <td className="py-2.5 px-4 text-emerald-600 dark:text-emerald-400 font-medium">Public (All visitors)</td>
            </tr>
            <tr>
              <td className="py-2.5 px-4 font-semibold text-neutral-900 dark:text-white">Projects &amp; Lit Club Posts</td>
              <td className="py-2.5 px-4">Approved projects, repo links, Build Journey milestones, approved writings, comments</td>
              <td className="py-2.5 px-4 text-emerald-600 dark:text-emerald-400 font-medium">Public once approved (Author &amp; Admins while pending)</td>
            </tr>
            <tr>
              <td className="py-2.5 px-4 font-semibold text-neutral-900 dark:text-white">Student ID Card Photo</td>
              <td className="py-2.5 px-4"><code className="font-mono">studentIdCardUrl</code> uploaded for verification</td>
              <td className="py-2.5 px-4 font-semibold text-amber-600 dark:text-amber-400">Account Owner &amp; Admins only</td>
            </tr>
            <tr>
              <td className="py-2.5 px-4 font-semibold text-neutral-900 dark:text-white">Payout Bank Details &amp; History</td>
              <td className="py-2.5 px-4">Bank name, 10-digit account number, account holder name, <code className="font-mono">/payouts</code> records</td>
              <td className="py-2.5 px-4 font-semibold text-amber-600 dark:text-amber-400">Account Owner &amp; Admins only</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h3 className="text-base font-bold text-neutral-900 dark:text-white pt-2">
        Firestore Security Rules &amp; Server Verification
      </h3>
      <ul className="list-disc list-inside space-y-1.5 text-xs text-neutral-600 dark:text-neutral-400">
        <li>
          <strong>Protected Privilege Fields:</strong> Firestore rules (<code className="font-mono">firestore.rules</code>) explicitly block clients from modifying <code className="font-mono">isAdmin</code>, <code className="font-mono">joinedAt</code>, <code className="font-mono">goCoins</code>, or <code className="font-mono">totalGoCoinsEarned</code>, or setting their own <code className="font-mono">verificationStatus</code> to <code className="font-mono">&apos;verified&apos;</code>.
        </li>
        <li>
          <strong>Immutable Ledger Records:</strong> Documents in <code className="font-mono">/xpLedger/&#123;ledgerId&#125;</code> and <code className="font-mono">/votes/&#123;voteId&#125;</code> disallow updates and arbitrary edits (<code className="font-mono">allow update: if false;</code>).
        </li>
        <li>
          <strong>Data Updates &amp; Deletion Requests:</strong> You can edit your profile, unlink your GitHub account, or replace your bank details anytime in <strong>My Profile</strong>. To request full account or project deletion, contact a platform admin or the Office of the Software Director.
        </li>
      </ul>
    </>
  );
}
