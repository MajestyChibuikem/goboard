import React from 'react';
import { Callout } from '../DocsBlocks';

/** The "gocoins-economy" chapter of the docs (moved out of DocsPage.tsx unchanged). */
export function GocoinsEconomyChapter() {
  return (
    <>
      <p>
        <strong>GoCoins (GC)</strong> are GoBoard&rsquo;s seasonal reward balance stored on your profile (<code className="font-mono">goCoins</code> and <code className="font-mono">totalGoCoinsEarned</code>) and managed in <strong>My Profile → Payday &amp; Wallet</strong> (<code className="font-mono">/profile?tab=wallet</code>).
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 my-4">
        <div className="p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40">
          <div className="font-mono text-xs font-bold text-neutral-400 mb-1">STEP 01</div>
          <div className="font-bold text-xs text-neutral-900 dark:text-white mb-1">Earn GoCoins</div>
          <p className="text-xs text-neutral-500">
            Accumulate GoCoins through seasonal campaigns, faculty bounties, and verified campus challenges.
          </p>
        </div>
        <div className="p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40">
          <div className="font-mono text-xs font-bold text-neutral-400 mb-1">STEP 02</div>
          <div className="font-bold text-xs text-neutral-900 dark:text-white mb-1">Verify Student ID</div>
          <p className="text-xs text-neutral-500">
            Upload your Godfrey Okoye University ID card so an admin can confirm you are an active student.
          </p>
        </div>
        <div className="p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40">
          <div className="font-mono text-xs font-bold text-neutral-400 mb-1">STEP 03</div>
          <div className="font-bold text-xs text-neutral-900 dark:text-white mb-1">Save Bank Details</div>
          <p className="text-xs text-neutral-500">
            Save your Nigerian bank name, 10-digit NUBAN account number, and account name in your Wallet tab.
          </p>
        </div>
      </div>

      <h3 className="text-base font-bold text-neutral-900 dark:text-white pt-2">
        How Payday Transfers Work
      </h3>
      <p>
        Your Wallet screen displays your live GoCoins balance alongside the current Naira conversion rate configured for the season (<code className="font-mono">nairaPer500Coins</code>) and the scheduled Payday countdown. When a season concludes, admins review all eligible students (those with <code className="font-mono">goCoins &gt; 0</code>, <code className="font-mono">verificationStatus === &apos;verified&apos;</code>, and saved bank details), process direct bank transfers, and record each transfer in the immutable <code className="font-mono">payouts</code> ledger.
      </p>

      <Callout type="note" title="Reporting a Payout Issue">
        If your bank transfer is delayed or your account details changed before Payday, update your bank details in <strong>Profile → Payday &amp; Wallet</strong> and contact the Software Director (Faculty of Computing) with your registered GoBoard email.
      </Callout>
    </>
  );
}
