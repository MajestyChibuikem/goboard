import React from 'react';
import { type Campaign } from '../../shared/campaigns';
import { CampaignCountdown } from '../CampaignCountdown';
import {
  Trophy,
  ExternalLink,
  Github,
  Palette,
  Heart,
  Figma,
} from 'lucide-react';
import type { CampaignHub } from './useCampaignHub';
import { LockedCampaignVault } from './LockedCampaignVault';
import { EntryAppLink, EntryChanges, MemberList } from './EntryExtras';
import { MyResult } from './MyResult';
import { entryNames, entryTypeLabel } from '../../shared/campaignTeams';
import { entryPeople } from '../../shared/campaignScores';

/** Part of the campaign window (moved out of CampaignHubModal.tsx unchanged). */
export function SubmissionsTab({ hub, campaign }: { hub: CampaignHub; campaign: Campaign }) {
  const { handleVoteSubmission, isCampaignUnlocked, phase, submissions, user, votingId, votingOpen, winners } = hub;
  const entered =
    !!user &&
    submissions.some(
      (s) =>
        (s.status === 'approved' || s.status === 'winner') &&
        entryPeople({ ...s, memberUids: s.members.map((m) => m.uid) }).includes(user.uid)
    );

  return (
    <div>
      {!isCampaignUnlocked ? (
        <LockedCampaignVault hub={hub} />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-neutral-900 dark:text-white">
                {phase === 'closed' ? `${campaign.title}: Results` : `${campaign.title} Showcase`}
              </h3>
              <p className="text-xs text-neutral-500">
                {votingOpen
                  ? 'Upvote your favourite entries. Voting closes when entries close.'
                  : phase === 'judging'
                  ? 'Voting is closed while the entries are judged.'
                  : phase === 'closed'
                  ? 'This campaign has ended. Congratulations to the winners!'
                  : 'Voting opens when the campaign does.'}
              </p>
            </div>
            <CampaignCountdown campaign={campaign} className="text-xs font-semibold text-neutral-600 dark:text-neutral-400" />
          </div>

          {phase === 'closed' && winners.length > 0 && (
            <div className="p-4 rounded-2xl border border-amber-300/60 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800/60">
              <div className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300 mb-1.5 flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5" /> {winners.length === 1 ? 'Winner' : 'Winners'}
              </div>
              <div className="text-sm font-semibold text-neutral-900 dark:text-white">
                {winners
                  .map(entryNames)
                  .join(' · ')}
              </div>
            </div>
          )}

          {phase === 'closed' && entered && <MyResult campaign={campaign} />}

          {submissions.length === 0 ? (
            <div className="p-10 text-center rounded-2xl border border-dashed border-neutral-200 dark:border-neutral-800 space-y-2">
              <Palette className="w-8 h-8 text-neutral-400 mx-auto" />
              <div className="text-sm font-bold text-neutral-800 dark:text-neutral-200">No entries in the showcase yet</div>
              <p className="text-xs text-neutral-500">
                {phase === 'open' ? 'Approved entries appear here. Be the first!' : 'Approved entries will appear here.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {submissions.map((sub) => {
                const hasVoted = user ? (sub.votedUserIds || []).includes(user.uid) : false;
                return (
                  <div
                    key={sub.id}
                    className={`rounded-2xl border bg-white dark:bg-neutral-900 overflow-hidden flex flex-col justify-between shadow-xs ${
                      sub.status === 'winner' ? 'border-amber-400' : 'border-neutral-200 dark:border-neutral-800'
                    }`}
                  >
                    <div>
                      <div className="px-4 pt-4 pb-1 flex items-center justify-between gap-2">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
                          {entryTypeLabel(sub)}
                        </span>
                        {sub.status === 'winner' ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-amber-400 text-neutral-950 inline-flex items-center gap-1">
                            <Trophy className="w-3 h-3" /> Winner
                          </span>
                        ) : sub.status !== 'approved' ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-amber-500 text-neutral-950">
                            {sub.status}
                          </span>
                        ) : null}
                      </div>

                      <div className="p-4 space-y-2">
                        {sub.members.length > 0 ? (
                          <MemberList members={sub.members} />
                        ) : (
                          <div className="text-sm font-extrabold text-neutral-900 dark:text-white">{entryNames(sub)}</div>
                        )}
                        <p className="text-xs text-neutral-600 dark:text-neutral-400 line-clamp-3">{sub.pitchSummary}</p>
                        <EntryChanges entry={sub} />
                      </div>
                    </div>

                    <div className="px-4 py-3 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <EntryAppLink entry={sub} />
                        <a
                          href={sub.figmaUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 text-xs font-bold flex items-center gap-1"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          {sub.figmaUrl?.includes('figma.com')
                            ? 'Figma'
                            : sub.figmaUrl?.includes('drive.google.com') || sub.figmaUrl?.includes('docs.google.com')
                            ? 'Google Drive'
                            : 'Link'}
                        </a>
                        <a
                          href={sub.repoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 text-xs font-bold flex items-center gap-1"
                        >
                          <Github className="w-3.5 h-3.5" /> Repo
                        </a>
                      </div>

                      <button
                        type="button"
                        disabled={!votingOpen || votingId === sub.id || sub.status === 'pending'}
                        title={votingOpen ? undefined : 'Voting is closed'}
                        onClick={() => handleVoteSubmission(sub.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition disabled:cursor-not-allowed ${
                          votingOpen ? 'cursor-pointer' : 'opacity-70'
                        } ${
                          hasVoted
                            ? 'bg-amber-500 text-neutral-950'
                            : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300'
                        }`}
                      >
                        <Heart className={`w-3.5 h-3.5 ${hasVoted ? 'fill-current' : ''}`} />
                        {sub.likes}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
