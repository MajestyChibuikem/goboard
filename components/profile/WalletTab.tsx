import React from 'react';
import { m as motion } from 'framer-motion';
import { formatDate } from '../../services/utils';
import { CampaignConfig } from '../../types';
import {
  Check,
  X,
  ShieldCheck,
  Coins,
  Building2,
  CreditCard,
  IdCard,
  AlertCircle,
  Clock,
  Upload,
  CheckCircle2,
} from 'lucide-react';
import type { ProfileDisplay } from './profileDisplay';
import type { PayoutDetailsState } from './usePayoutDetails';
import type { UserProfile as Profile } from '../../contexts/AuthContext';

/** Part of the profile page (moved out of UserProfile.tsx unchanged). */
export function WalletTab({ view, payout, profile, campaignConfig }: {
  view: ProfileDisplay;
  payout: PayoutDetailsState;
  profile: Profile;
  campaignConfig: CampaignConfig;
}) {
  const { hasCoins, isIdVerified, hasBankInfo, completedStepsCount, isFullyQualifiedForPayday, estimatedNaira } = view;
  const { idCardInputRef, uploadingIdCard, savingBank, bankForm, setBankForm, handleSaveBankDetails } = payout;

  return (
    <motion.div
      key="tab-wallet"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-6"
    >
      {/* Wallet Summary Hero */}
      <div className="bg-gradient-to-br from-[#0f172a] via-[#1e293b] to-[#1e3a8a] text-white rounded-3xl p-6 sm:p-8 shadow-card relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/30 text-amber-300 text-xs font-semibold mb-3">
              <Coins className="w-3.5 h-3.5" />
              Season {campaignConfig.seasonNumber} Payday Wallet
            </div>
            <div className="flex items-baseline gap-3">
              <span className="text-4xl sm:text-5xl font-extrabold tracking-tight">
                {(profile.goCoins || 0).toLocaleString()}
              </span>
              <span className="text-lg font-semibold text-amber-300">GoCoins</span>
            </div>
            <p className="text-sm text-blue-100/80 mt-2">
              Estimated Payday Value:{' '}
              <strong className="text-white font-bold">₦{estimatedNaira.toLocaleString()}</strong>{' '}
              <span className="text-xs text-blue-200/70">
                (Rate: 500 GC = ₦{(campaignConfig.nairaPer500Coins || 500).toLocaleString()})
              </span>
            </p>
          </div>

          <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-4 sm:p-5 shrink-0">
            <div className="text-xs text-blue-200 uppercase tracking-wider font-semibold mb-1">
              Next Payday
            </div>
            <div className="text-lg font-bold text-white">
              {formatDate(campaignConfig.paydayDate).split(',')[0]}
            </div>
            <div className="text-xs text-emerald-300 font-medium mt-1">
              ✨ Season 1: No minimum coin limit!
            </div>
          </div>
        </div>
      </div>

      {/* Overall Qualification Banner */}
      <div
        className={`rounded-2xl border p-5 flex items-start gap-3.5 ${isFullyQualifiedForPayday
          ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/80 text-emerald-900 dark:text-emerald-200'
          : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/80 text-amber-900 dark:text-amber-200'
          }`}
      >
        {isFullyQualifiedForPayday ? (
          <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
        ) : (
          <AlertCircle className="w-6 h-6 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        )}
        <div>
          <h3 className="text-sm font-bold">
            {isFullyQualifiedForPayday
              ? 'You are Qualified for Payday Payout!'
              : `Payday Readiness Checklist (${completedStepsCount} of 3 Completed)`}
          </h3>
          <p className="text-xs mt-1 leading-relaxed opacity-85">
            {isFullyQualifiedForPayday
              ? 'Everything is set. On Payday, the admin will transfer your GoCoins reward to your saved bank account.'
              : 'There is no manual withdrawal queue—complete all 3 steps below before Payday so you are automatically included on the admin payout roster.'}
          </p>
        </div>
      </div>

      {/* Step 1: Earn GoCoins */}
      <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold shrink-0 ${hasCoins
                ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400'
                }`}
            >
              {hasCoins ? <Check className="w-4 h-4" /> : '1'}
            </div>
            <div>
              <h4 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                Earn GoCoins from Exam Paper Bounties
              </h4>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                Each approved exam question paper awards <strong>500 GoCoins</strong>. Season 1 has zero minimum threshold to get paid!
              </p>
            </div>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full text-xs font-semibold shrink-0 ${hasCoins
              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
              : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400'
              }`}
          >
            {hasCoins ? `${profile.goCoins} GC Ready` : '0 GC'}
          </span>
        </div>
      </div>

      {/* Step 2: Student ID Card Verification */}
      <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-4">
          <div className="flex items-start gap-3.5">
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold shrink-0 ${isIdVerified
                ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                : profile.verificationStatus === 'pending'
                  ? 'bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                  : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400'
                }`}
            >
              {isIdVerified ? <Check className="w-4 h-4" /> : '2'}
            </div>
            <div>
              <h4 className="text-sm font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                Student ID Card Verification
                <span className="text-[11px] font-normal text-neutral-400 dark:text-neutral-500">(Anti-Smurf Check)</span>
              </h4>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                Upload a clear photo of your GoUni Student ID card. Only visible to you and admins.
              </p>
            </div>
          </div>

          {/* Status Badge */}
          <div className="shrink-0">
            {profile.verificationStatus === 'verified' && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                <ShieldCheck className="w-3.5 h-3.5" /> Verified
              </span>
            )}
            {profile.verificationStatus === 'pending' && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                <Clock className="w-3.5 h-3.5" /> Pending Admin Review
              </span>
            )}
            {profile.verificationStatus === 'rejected' && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800">
                <X className="w-3.5 h-3.5" /> Rejected
              </span>
            )}
            {(!profile.verificationStatus || profile.verificationStatus === 'none') && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300">
                Not Uploaded
              </span>
            )}
          </div>
        </div>

        {profile.verificationStatus === 'rejected' && profile.verificationRejectionReason && (
          <div className="mb-4 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/80 text-xs text-red-700 dark:text-red-300">
            <strong>Reason:</strong> {profile.verificationRejectionReason}
          </div>
        )}

        <div className="pl-0 sm:pl-11 flex flex-col sm:flex-row items-start sm:items-center gap-4">
          {profile.studentIdCardUrl && (
            <div className="w-40 h-24 rounded-xl border border-neutral-200 dark:border-neutral-700 overflow-hidden bg-neutral-50 dark:bg-neutral-800 shrink-0">
              <img
                src={profile.studentIdCardUrl}
                alt="Student ID Card"
                className="w-full h-full object-cover"
              />
            </div>
          )}

          {profile.verificationStatus !== 'verified' && (
            <button
              type="button"
              onClick={() => idCardInputRef.current?.click()}
              disabled={uploadingIdCard}
              className="px-4 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-100 dark:hover:bg-white text-white dark:text-neutral-900 text-xs font-semibold flex items-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
            >
              <IdCard className="w-4 h-4" />
              {uploadingIdCard
                ? 'Uploading ID Card...'
                : profile.studentIdCardUrl
                  ? 'Replace Student ID Photo'
                  : 'Upload Student ID Card'}
            </button>
          )}
        </div>
      </div>

      {/* Step 3: Payout Bank Account Details */}
      <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-6">
        <div className="flex items-start justify-between gap-4 mb-5">
          <div className="flex items-start gap-3.5">
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold shrink-0 ${hasBankInfo
                ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400'
                }`}
            >
              {hasBankInfo ? <Check className="w-4 h-4" /> : '3'}
            </div>
            <div>
              <h4 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                Payout Bank Account Details
              </h4>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                Save the bank account where your Payday rewards should be sent.
              </p>
            </div>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full text-xs font-semibold shrink-0 ${hasBankInfo
              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
              : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400'
              }`}
          >
            {hasBankInfo ? 'Saved' : 'Required'}
          </span>
        </div>

        <form onSubmit={handleSaveBankDetails} className="pl-0 sm:pl-11 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                Bank Name
              </label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-neutral-400 dark:text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={bankForm.bankName}
                  onChange={(e) => setBankForm({ ...bankForm, bankName: e.target.value })}
                  placeholder="e.g. OPay, GTBank, Kuda"
                  className="w-full pl-9 pr-3.5 py-2.5 border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 rounded-xl text-sm focus:ring-2 focus:ring-gouni-primary/20 focus:border-gouni-primary/40 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                Account Number (10 digits)
              </label>
              <div className="relative">
                <CreditCard className="w-4 h-4 text-neutral-400 dark:text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  maxLength={10}
                  value={bankForm.accountNumber}
                  onChange={(e) =>
                    setBankForm({ ...bankForm, accountNumber: e.target.value.replace(/\D/g, '') })
                  }
                  placeholder="0123456789"
                  className="w-full pl-9 pr-3.5 py-2.5 border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 rounded-xl text-sm font-mono focus:ring-2 focus:ring-gouni-primary/20 focus:border-gouni-primary/40 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                Account Name
              </label>
              <input
                type="text"
                required
                value={bankForm.accountName}
                onChange={(e) => setBankForm({ ...bankForm, accountName: e.target.value })}
                placeholder="Full name on account"
                className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 rounded-xl text-sm focus:ring-2 focus:ring-gouni-primary/20 focus:border-gouni-primary/40 outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingBank}
              className="px-5 py-2.5 rounded-xl bg-gouni-primary hover:bg-blue-800 text-white text-xs font-semibold transition-colors disabled:opacity-60 flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              {savingBank ? 'Saving...' : 'Save Bank Details'}
            </button>
          </div>
        </form>
      </div>
    </motion.div>
  );
}
