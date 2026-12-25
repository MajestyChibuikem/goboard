import React from 'react';
import { Button } from '../Button';
import {
  Check,
  X,
  Trophy,
  ExternalLink,
} from 'lucide-react';
import { formatDate } from '../../services/utils';
import type { CampaignEntriesState } from './useCampaignEntries';
import type { LightboxState } from './useLightbox';
import { CampaignEditor } from './CampaignEditor';
import { EntryAppLink, EntryChanges, MemberList } from '../campaignHub/EntryExtras';
import { entryNames, entryTypeLabel } from '../../shared/campaignTeams';

/** The "design-campaign" tab of the admin page (moved out of AdminQueue.tsx unchanged). */
export function DesignCampaignTab({ entries, lightbox }: { entries: CampaignEntriesState; lightbox: LightboxState }) {
  const { setLightboxImages, setLightboxIndex, setLightboxCaption } = lightbox;
  const {
    campaignProcessingId,
    campaignRejectId,
    setCampaignRejectId,
    campaignRejectReason,
    setCampaignRejectReason,
    entriesCampaignId,
    setEntriesCampaignId,
    visibleCampaignSubmissions,
    handleApproveCampaignSub,
    handleRejectCampaignSub,
    handleCrownCampaignWinner,
  } = entries;

  return (
    <div className="space-y-4">
      <CampaignEditor onSelect={setEntriesCampaignId} entries={entries} />

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
        <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
          Entries{entriesCampaignId ? ` for ${entriesCampaignId}` : ' (all campaigns)'}
        </h3>
        {entriesCampaignId && (
          <button
            type="button"
            onClick={() => setEntriesCampaignId(null)}
            className="text-xs font-semibold text-neutral-500 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
          >
            Show all campaigns
          </button>
        )}
      </div>

      {visibleCampaignSubmissions.length === 0 ? (
        <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-10 text-center space-y-2">
          <Trophy className="w-8 h-8 text-amber-500 mx-auto" />
          <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
            No entries yet
          </h3>
          <p className="text-xs text-neutral-500">
            Entries from students who meet the campaign's XP requirement will appear here for review.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleCampaignSubmissions.map((sub) => (
            <div
              key={sub.id}
              className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 flex flex-col justify-between gap-4 shadow-xs"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-neutral-900 dark:text-white">
                      {entryNames(sub)}
                    </div>
                    <div className="text-[11px] text-neutral-400">
                      {entryTypeLabel(sub)} • {formatDate(sub.createdAt)} • {sub.likes} votes{!entriesCampaignId ? ` • ${sub.campaignId}` : ''}
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                      sub.status === 'winner'
                        ? 'bg-amber-400 text-neutral-950'
                        : sub.status === 'approved'
                        ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                        : sub.status === 'rejected'
                        ? 'bg-red-500/20 text-red-700 dark:text-red-300'
                        : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {sub.status}
                  </span>
                </div>

                <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
                  {sub.pitchSummary}
                </p>
                <MemberList members={sub.members} />
                <EntryChanges entry={sub} />

                {sub.screenshots && sub.screenshots.length > 0 && (
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {sub.screenshots.map((imgUrl, idx) => (
                      <button
                        key={imgUrl}
                        type="button"
                        onClick={() => {
                          setLightboxImages(sub.screenshots);
                          setLightboxIndex(idx);
                          setLightboxCaption(`${sub.displayName} — ${sub.campaignId}`);
                        }}
                        className="w-20 h-16 rounded-lg overflow-hidden border border-neutral-200 dark:border-neutral-700 shrink-0 cursor-pointer"
                      >
                        <img src={imgUrl} alt="Mockup" className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  <EntryAppLink entry={sub} />
                  <a
                    href={sub.figmaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />{' '}
                    {sub.figmaUrl?.includes('drive.google.com') || sub.figmaUrl?.includes('docs.google.com')
                      ? 'Inspect Google Drive'
                      : 'Inspect Figma'}
                  </a>
                  <a
                    href={sub.repoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Inspect GitHub README Pitch
                  </a>
                </div>
              </div>

              {/* Admin Actions */}
              <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 space-y-2">
                {campaignRejectId === sub.id ? (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={campaignRejectReason}
                      onChange={(e) => setCampaignRejectReason(e.target.value)}
                      placeholder="Reason for rejection..."
                      className="w-full px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-xs"
                    />
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setCampaignRejectId(null);
                          setCampaignRejectReason('');
                        }}
                      >
                        Cancel
                      </Button>
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => handleRejectCampaignSub(sub.id)}
                        isLoading={campaignProcessingId === sub.id}
                      >
                        Confirm Reject
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    {sub.status === 'pending' && (
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => handleApproveCampaignSub(sub.id)}
                        isLoading={campaignProcessingId === sub.id}
                      >
                        <Check className="w-3.5 h-3.5 mr-1" /> Approve (+50 XP{sub.members.length > 0 ? ' each' : ''})
                      </Button>
                    )}
                    {sub.status === 'approved' && (
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => handleCrownCampaignWinner(sub.id)}
                        isLoading={campaignProcessingId === sub.id}
                      >
                        <Trophy className="w-3.5 h-3.5 mr-1" /> Crown Winner
                      </Button>
                    )}
                    {sub.status !== 'rejected' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setCampaignRejectId(sub.id)}
                      >
                        <X className="w-3.5 h-3.5 mr-1" /> Reject
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
