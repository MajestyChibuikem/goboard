import React from 'react';
import { type Campaign } from '../../shared/campaigns';
import { CampaignCountdown, PHASE_LABEL } from '../CampaignCountdown';
import {
  Sparkles,
  AlertCircle,
  Lock,
  Github,
  Loader2,
  Users,
} from 'lucide-react';
import type { CampaignHub } from './useCampaignHub';
import { LockedCampaignVault } from './LockedCampaignVault';
import { MemberList } from './EntryExtras';

/** Part of the campaign window (moved out of CampaignHubModal.tsx unchanged). */
export function UploadTab({ hub, campaign }: { hub: CampaignHub; campaign: Campaign }) {
  const { figmaUrl, formError, handleSubmitCampaignDesign, handleValidateRepo, isCampaignUnlocked, now, partnerUsername, phase, pitchSummary, profile, repoUrl, repoValidationInfo, setActiveTab, setFigmaUrl, setPartnerUsername, setPitchSummary, setRepoUrl, setRepoValidationInfo, setTeamSize, submittingDesign, teamSize, validatingRepo, winners, teamState, appUrl, setAppUrl, changesText, setChangesText } = hub;

  return (
    <div>
      {!isCampaignUnlocked ? (
        <LockedCampaignVault hub={hub} />
      ) : phase !== 'open' && !profile?.isAdmin ? (
        <div className="p-8 text-center rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 space-y-3 max-w-xl mx-auto">
          <Lock className="w-6 h-6 text-neutral-400 mx-auto" />
          <div className="text-sm font-bold text-neutral-900 dark:text-white">
            {phase === 'upcoming'
              ? 'Entries are not open yet'
              : phase === 'judging'
              ? 'Entries are closed. Judging is underway.'
              : 'This campaign has ended'}
          </div>
          <CampaignCountdown campaign={campaign} className="text-xs text-neutral-500 justify-center" />
          {phase === 'closed' && (
            <div>
              <button
                type="button"
                onClick={() => setActiveTab('submissions')}
                className="mt-1 px-4 py-2 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 font-semibold text-xs cursor-pointer"
              >
                See winners
              </button>
            </div>
          )}
        </div>
      ) : campaign.teamMode === 'team' && !teamState.readyTeam && !profile?.isAdmin ? (
        <div className="p-8 text-center rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 space-y-3 max-w-xl mx-auto">
          <Users className="w-6 h-6 text-neutral-400 mx-auto" />
          <div className="text-sm font-bold text-neutral-900 dark:text-white">Your team comes first</div>
          <p className="text-xs text-neutral-500">
            {teamState.stage === 'forming'
              ? `You can enter once teams lock on ${new Date(campaign.teamsLockAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}.`
              : 'You can enter once you’re on a complete team.'}
          </p>
          <button
            type="button"
            onClick={() => setActiveTab('team')}
            className="px-4 py-2 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 font-semibold text-xs cursor-pointer"
          >
            Go to your team
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmitCampaignDesign} className="space-y-5 max-w-2xl mx-auto">
          <div>
            <h3 className="text-lg font-extrabold text-neutral-900 dark:text-white">Enter {campaign.title}</h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              {campaign.allowForks ? 'Fork the app’s repository, or use a public one of your own,' : 'Create a public GitHub repository'}
              {campaign.minReadmeWords > 0 ? (
                <>
                  {' '}with your written pitch (at least {campaign.minReadmeWords} words in <code className="font-mono">README.md</code>)
                </>
              ) : null}{' '}
              and add your {campaign.linkLabel}.
            </p>
            {phase !== 'open' && profile?.isAdmin && (
              <p className="mt-2 text-[11px] font-semibold text-amber-600">
                Admin: this campaign is not open ({phase ? PHASE_LABEL[phase] : ''}). Students can't submit right now.
              </p>
            )}
          </div>

          {formError && (
            <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {campaign.teamMode === 'solo_or_duo' && (
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTeamSize('solo')}
                className={`p-3.5 rounded-xl border text-left transition cursor-pointer ${
                  teamSize === 'solo'
                    ? 'border-neutral-900 dark:border-white bg-neutral-900/5 dark:bg-white/10'
                    : 'border-neutral-200 dark:border-neutral-800'
                }`}
              >
                <div className="text-xs font-extrabold text-neutral-900 dark:text-white">Solo</div>
                <div className="text-[11px] text-neutral-500">Competing on your own</div>
              </button>
              <button
                type="button"
                onClick={() => setTeamSize('duo')}
                className={`p-3.5 rounded-xl border text-left transition cursor-pointer ${
                  teamSize === 'duo'
                    ? 'border-neutral-900 dark:border-white bg-neutral-900/5 dark:bg-white/10'
                    : 'border-neutral-200 dark:border-neutral-800'
                }`}
              >
                <div className="text-xs font-extrabold text-neutral-900 dark:text-white">Duo (max 2)</div>
                <div className="text-[11px] text-neutral-500">With one campus partner</div>
              </button>
            </div>
          )}

          {campaign.teamMode === 'solo_or_duo' && teamSize === 'duo' && (
            <div>
              <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1.5">
                Partner’s GitHub @username or GoBoard display name
              </label>
              <input
                type="text"
                value={partnerUsername}
                onChange={(e) => setPartnerUsername(e.target.value)}
                placeholder="e.g. @chidi_ux"
                className="w-full px-4 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-sm"
              />
            </div>
          )}

          {campaign.teamMode === 'team' && (
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-neutral-700 dark:text-neutral-300">Your team</div>
              {teamState.readyTeam ? (
                <MemberList members={teamState.readyTeam.members} />
              ) : (
                <p className="text-xs text-neutral-500">Your team isn’t ready, so this form can’t be sent yet.</p>
              )}
              <p className="text-[11px] text-neutral-500">One person enters for the whole team.</p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1.5">
                Public GitHub repository URL
              </label>
              <input
                type="url"
                value={repoUrl}
                onChange={(e) => {
                  setRepoUrl(e.target.value);
                  setRepoValidationInfo(null);
                }}
                placeholder="https://github.com/username/my-entry"
                className="w-full px-4 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1.5">
                {campaign.linkLabel.charAt(0).toUpperCase() + campaign.linkLabel.slice(1)}
              </label>
              <input
                type="url"
                value={figmaUrl}
                onChange={(e) => {
                  setFigmaUrl(e.target.value);
                  setRepoValidationInfo(null);
                }}
                placeholder="https://..."
                className="w-full px-4 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-sm"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
            <div className="text-xs text-neutral-600 dark:text-neutral-400">
              {repoValidationInfo ? (
                <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                  ✓ Verified {repoValidationInfo.repoFullName} ({repoValidationInfo.wordCount} words in README.md)
                </span>
              ) : (
                <span>
                  Check that your repo is public
                  {campaign.minReadmeWords > 0 ? ` and its README has at least ${campaign.minReadmeWords} words` : ''}.
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={handleValidateRepo}
              disabled={validatingRepo}
              className="px-3 py-1.5 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 text-xs font-bold shrink-0 cursor-pointer"
            >
              {validatingRepo ? 'Checking...' : 'Verify Repo'}
            </button>
          </div>

          {campaign.needsAppUrl && (
            <div>
              <label htmlFor="campaign-app-url" className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1.5">
                Link to your working app
              </label>
              <input
                id="campaign-app-url"
                type="url"
                value={appUrl}
                onChange={(e) => setAppUrl(e.target.value)}
                placeholder="https://your-app.vercel.app"
                className="w-full px-4 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-sm"
              />
            </div>
          )}

          {campaign.maxChanges > 0 && (
            <div>
              <label htmlFor="campaign-changes" className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1.5">
                Pull requests to judge (up to {campaign.maxChanges}, one per line)
              </label>
              <textarea
                id="campaign-changes"
                rows={4}
                value={changesText}
                onChange={(e) => setChangesText(e.target.value)}
                placeholder="https://github.com/username/my-entry/pull/1"
                className="w-full px-4 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-sm"
              />
              <p className="mt-1 text-[11px] text-neutral-500">
                One change is one user problem solved, in one pull request in your own repository.
              </p>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1.5">
              Short showcase summary (2–3 sentences)
            </label>
            <textarea
              rows={3}
              value={pitchSummary}
              onChange={(e) => setPitchSummary(e.target.value)}
              placeholder="What did you build or improve, and why does it matter?"
              className="w-full px-4 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-sm"
            />
          </div>

          <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-xs text-neutral-600 dark:text-neutral-400 flex items-start gap-3">
            <Github className="w-5 h-5 text-neutral-500 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-neutral-800 dark:text-neutral-200 mb-0.5">No image upload needed on GoBoard</div>
              <p className="leading-relaxed">
                Put screenshots, mockups and your rationale in your repository&apos;s <code className="font-mono font-bold">README.md</code> or behind your link.
              </p>
            </div>
          </div>

          <button
            type="submit"
            disabled={submittingDesign}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-extrabold text-sm shadow-md hover:brightness-105 transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {submittingDesign ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Checking and submitting...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Submit Entry
              </>
            )}
          </button>
        </form>
      )}
    </div>
  );
}
