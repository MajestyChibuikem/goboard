import React from 'react';
import { useToast } from '../Toast';
import { Button } from '../Button';
import {
  Check,
  BadgeCheck,
  Coins,
  Copy,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Building2,
} from 'lucide-react';
import type { PaydayState } from './usePayday';
import { isoToDatetimeLocal, type CampaignSettingsState } from './useCampaignSettings';

/** The "payday" tab of the admin page (moved out of AdminQueue.tsx unchanged). */
export function PaydayTab({ payday, settings }: { payday: PaydayState; settings: CampaignSettingsState }) {
  const { toast } = useToast();
  const {
    campaignConfig,
    setIsConfigDirty,
    editTitle,
    setEditTitle,
    editDescription,
    setEditDescription,
    editNairaRate,
    setEditNairaRate,
    editRewardPerPaper,
    setEditRewardPerPaper,
    editPaydayDate,
    setEditPaydayDate,
    editIsActive,
    setEditIsActive,
    savingConfig,
    handleSaveCampaignConfig,
  } = settings;
  const {
    usersWithCoins,
    payoutHistory,
    payingStudentUid,
    confirmPayUid,
    setConfirmPayUid,
    qualifiedPaydayUsers,
    incompletePaydayUsers,
    totalQualifiedNaira,
    totalQualifiedCoins,
    handleMarkPaid,
    handleCopyRosterCsv,
  } = payday;

  return (
    <div className="space-y-8">
      {/* 1. Campaign Economy & Payday Countdown Settings */}
      <form
        onSubmit={handleSaveCampaignConfig}
        className="bg-white dark:bg-neutral-900 rounded-3xl border border-neutral-200 dark:border-neutral-800 p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 dark:border-neutral-800 pb-4">
          <div>
            <h2 className="text-base font-extrabold text-neutral-900 dark:text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              Season {campaignConfig.seasonNumber} Economy & Payday
              Configuration
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Adjust the live GoCoins-to-Naira exchange rate, reward per
              paper, and the Payday countdown timer shown on the homepage.
            </p>
          </div>

          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={editIsActive}
              onChange={(e) => {
                setEditIsActive(e.target.checked);
                setIsConfigDirty(true);
              }}
              className="rounded border-neutral-300 dark:border-neutral-600 text-indigo-600 focus:ring-indigo-500"
            />
            <span className="text-xs font-bold text-neutral-700 dark:text-neutral-300">
              Campaign Banner Active
            </span>
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
              Exchange Rate (₦ per 500 GoCoins)
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-neutral-400 dark:text-neutral-500">
                ₦
              </span>
              <input
                type="number"
                min={1}
                value={editNairaRate}
                onChange={(e) => {
                  setEditNairaRate(e.target.value);
                  setIsConfigDirty(true);
                }}
                className="w-full pl-8 pr-4 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
              Reward per Winning Paper (GC)
            </label>
            <input
              type="number"
              min={50}
              step={50}
              value={editRewardPerPaper}
              onChange={(e) => {
                setEditRewardPerPaper(e.target.value);
                setIsConfigDirty(true);
              }}
              className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              required
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider">
                Payday Date & Time
              </label>
              <div className="flex items-center gap-1">
                {[3, 7, 14].map((days) => (
                  <button
                    type="button"
                    key={days}
                    onClick={() => {
                      const target = new Date(
                        Date.now() + days * 24 * 60 * 60 * 1000
                      ).toISOString();
                      setEditPaydayDate(isoToDatetimeLocal(target));
                      setIsConfigDirty(true);
                    }}
                    className="px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-[10px] font-bold text-neutral-600 dark:text-neutral-300 cursor-pointer"
                  >
                    +{days}d
                  </button>
                ))}
              </div>
            </div>
            <input
              type="datetime-local"
              value={editPaydayDate}
              onChange={(e) => {
                setEditPaydayDate(e.target.value);
                setIsConfigDirty(true);
              }}
              className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
              Banner Headline
            </label>
            <input
              type="text"
              value={editTitle}
              onChange={(e) => {
                setEditTitle(e.target.value);
                setIsConfigDirty(true);
              }}
              className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
              Banner Description
            </label>
            <input
              type="text"
              value={editDescription}
              onChange={(e) => {
                setEditDescription(e.target.value);
                setIsConfigDirty(true);
              }}
              className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              required
            />
          </div>
        </div>

        <div className="flex justify-end">
          <Button
            type="submit"
            variant="primary"
            className="rounded-xl"
            isLoading={savingConfig}
          >
            Save Campaign Settings
          </Button>
        </div>
      </form>

      {/* 2. Qualified Payday Roster */}
      <div className="bg-white dark:bg-neutral-900 rounded-3xl border border-neutral-200 dark:border-neutral-800 overflow-hidden">
        <div className="p-6 border-b border-neutral-100 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-extrabold text-neutral-900 dark:text-white">
                Qualified Payday Roster
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                {qualifiedPaydayUsers.length} Ready to Pay
              </span>
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Students below have <strong>GoCoins &gt; 0</strong>, a{' '}
              <strong>Verified Student ID</strong>, and saved{' '}
              <strong>Bank Account Details</strong>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60 text-xs">
              <span className="text-emerald-700 dark:text-emerald-300 font-medium">
                Total Payout:{' '}
              </span>
              <strong className="text-emerald-950 dark:text-emerald-100 font-black">
                ₦{totalQualifiedNaira.toLocaleString()}
              </strong>{' '}
              <span className="text-emerald-700 dark:text-emerald-300">
                ({totalQualifiedCoins.toLocaleString()} GC)
              </span>
            </div>

            {qualifiedPaydayUsers.length > 0 && (
              <Button
                size="sm"
                variant="outline"
                className="rounded-xl text-xs"
                onClick={handleCopyRosterCsv}
              >
                <Copy className="w-3.5 h-3.5" />
                Copy CSV
              </Button>
            )}
          </div>
        </div>

        {qualifiedPaydayUsers.length === 0 ? (
          <div className="p-12 text-center">
            <CheckCircle2 className="w-10 h-10 text-neutral-200 dark:text-neutral-700 mx-auto mb-2" />
            <div className="text-sm font-bold text-neutral-900 dark:text-white">
              No students currently waiting in the Qualified Payday Roster
            </div>
            <p className="text-xs text-neutral-400 dark:text-neutral-500 mt-1">
              Once verified students earn GoCoins and save their bank
              details, they will automatically appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
            {qualifiedPaydayUsers.map((student) => (
              <div
                key={student.uid}
                className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-neutral-50/60 dark:hover:bg-neutral-800/40 transition-colors"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-extrabold text-neutral-900 dark:text-white">
                      {student.displayName || 'Student'}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                      <BadgeCheck className="w-3 h-3" />
                      Verified ID
                    </span>
                    <span className="text-xs text-neutral-400 dark:text-neutral-500">
                      {student.email}
                    </span>
                  </div>

                  {/* Bank Details Pill */}
                  <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-700 dark:text-neutral-300 pt-1">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-neutral-100 dark:bg-neutral-800 font-semibold">
                      <Building2 className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400" />
                      {student.bankDetails.bankName}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(
                          student.bankDetails.accountNumber
                        );
                        toast(
                          `Copied account number ${student.bankDetails.accountNumber}`,
                          'info'
                        );
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-900 dark:text-indigo-300 font-mono font-bold hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors cursor-pointer"
                      title="Click to copy account number"
                    >
                      {student.bankDetails.accountNumber}
                      <Copy className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                    </button>
                    <span className="font-semibold text-neutral-600 dark:text-neutral-400 uppercase">
                      {student.bankDetails.accountName}
                    </span>
                  </div>
                </div>

                {/* Amount & Mark Paid Action */}
                <div className="flex flex-wrap items-center gap-4">
                  <div className="text-right">
                    <div className="text-base font-black text-emerald-700 dark:text-emerald-400">
                      ₦{student.nairaEquivalent.toLocaleString()}
                    </div>
                    <div className="text-[11px] font-bold text-amber-700 dark:text-amber-400">
                      {student.goCoins.toLocaleString()} GoCoins
                    </div>
                  </div>

                  {confirmPayUid === student.uid ? (
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="primary"
                        className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs"
                        onClick={() => handleMarkPaid(student)}
                        isLoading={payingStudentUid === student.uid}
                      >
                        Confirm Paid ₦
                        {student.nairaEquivalent.toLocaleString()}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="rounded-xl text-xs"
                        onClick={() => setConfirmPayUid(null)}
                      >
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <Button
                      size="sm"
                      variant="primary"
                      className="rounded-xl bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-100 text-xs"
                      onClick={() => setConfirmPayUid(student.uid)}
                    >
                      <Check className="w-3.5 h-3.5" />
                      Mark Paid
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3. Students with Coins but Incomplete Payday Setup */}
      {incompletePaydayUsers.length > 0 && (
        <div className="bg-white dark:bg-neutral-900 rounded-3xl border border-neutral-200 dark:border-neutral-800 overflow-hidden">
          <div className="p-5 border-b border-neutral-100 dark:border-neutral-800">
            <h3 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-500" />
              Earned GoCoins — Awaiting ID Verification or Bank Details (
              {incompletePaydayUsers.length})
            </h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              These students have GoCoins &gt; 0 but must finish their
              Payday Readiness Checklist before they move to the Qualified
              Payday Roster.
            </p>
          </div>
          <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
            {incompletePaydayUsers.map((u) => (
              <div
                key={u.uid}
                className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div>
                  <span className="font-bold text-neutral-900 dark:text-white">
                    {u.displayName || 'Student'}
                  </span>{' '}
                  <span className="text-neutral-400 dark:text-neutral-500">({u.email})</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1 rounded-lg">
                    {u.goCoins.toLocaleString()} GC (₦
                    {u.nairaEquivalent.toLocaleString()})
                  </span>
                  <span
                    className={`px-2.5 py-1 rounded-lg font-semibold ${
                      u.isVerified
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                        : 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400'
                    }`}
                  >
                    {u.isVerified
                      ? '✓ ID Verified'
                      : `✗ ID: ${u.verificationStatus || 'unverified'}`}
                  </span>
                  <span
                    className={`px-2.5 py-1 rounded-lg font-semibold ${
                      u.hasBank
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                        : 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400'
                    }`}
                  >
                    {u.hasBank ? '✓ Bank Saved' : '✗ Missing Bank Details'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. Payout Audit History */}
      {payoutHistory.length > 0 && (
        <div className="bg-white dark:bg-neutral-900 rounded-3xl border border-neutral-200 dark:border-neutral-800 overflow-hidden">
          <div className="p-5 border-b border-neutral-100 dark:border-neutral-800">
            <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
              Recent Payday Payout History
            </h3>
          </div>
          <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
            {payoutHistory.map((record) => (
              <div
                key={record.id}
                className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div>
                  <span className="font-bold text-neutral-900 dark:text-white">
                    {record.displayName}
                  </span>
                  <span className="text-neutral-400 dark:text-neutral-500 ml-2">
                    {record.bankDetails?.bankName} •{' '}
                    {record.bankDetails?.accountNumber} (
                    {record.bankDetails?.accountName})
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-extrabold text-emerald-700 dark:text-emerald-400">
                    ₦{record.nairaAmount.toLocaleString()} (
                    {record.coinsPaid.toLocaleString()} GC)
                  </span>
                  <span className="text-neutral-400 dark:text-neutral-500">
                    {new Date(record.paidAt).toLocaleString()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
