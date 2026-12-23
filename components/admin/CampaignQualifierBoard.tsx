import React, { useEffect, useState } from 'react';
import { Check, ClipboardCheck, ExternalLink, X } from 'lucide-react';
import type { Campaign } from '../../shared/campaigns';
import {
  QUALIFIER_FEEDBACK_MAX,
  QUALIFIER_LINK_LABEL,
  qualifierStage,
  type CampaignQualifier,
  type QualifierLinkKey,
} from '../../shared/campaignQualifiers';
import { CAMPAIGN_ROLES, isHttpsUrl, ROLE_LABEL } from '../../shared/campaignTeams';
import { subscribeToCampaignQualifiers } from '../../services/firestoreService';
import { campaignTeamAction } from '../../services/xpClient';
import { useToast } from '../Toast';
import { useNow } from '../CampaignCountdown';
import { Button } from '../Button';

/** Qualifier work to review. Passing someone signs them up in their role. */
export function CampaignQualifierBoard({ campaign }: { campaign: Campaign }) {
  const { toast } = useToast();
  const now = useNow(30_000);
  const [list, setList] = useState<CampaignQualifier[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [writingTo, setWritingTo] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');
  const [busyUid, setBusyUid] = useState<string | null>(null);

  useEffect(() => {
    setList(null);
    setFailed(false);
    setWritingTo(null);
    return subscribeToCampaignQualifiers(campaign.id, setList, () => setFailed(true));
  }, [campaign.id]);

  const stage = qualifierStage(campaign, now);
  const review = async (q: CampaignQualifier, pass: boolean) => {
    setBusyUid(q.uid);
    try {
      await campaignTeamAction({ action: 'qualifier_review', campaignId: campaign.id, uid: q.uid, pass, feedback: pass ? '' : feedback, submittedAt: q.submittedAt });
      toast(pass ? `${q.name} qualified and has been told.` : `Feedback sent to ${q.name}.`, 'success');
      setWritingTo(null);
      setFeedback('');
    } catch (err: any) {
      toast(err?.message || 'That did not work. Please try again.', 'error');
    } finally {
      setBusyUid(null);
    }
  };

  const row = (q: CampaignQualifier) => (
    <li key={q.uid} className="py-3 border-b border-neutral-100 dark:border-neutral-800 last:border-0 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-neutral-600 dark:text-neutral-400 min-w-0 break-words">
          <span className="font-bold text-neutral-900 dark:text-white">{q.name}</span> · {ROLE_LABEL[q.role]}
        </div>
        {stage !== 'none' && writingTo !== q.uid && (
          <div className="flex gap-2">
            {q.status !== 'passed' && (
              <Button size="sm" variant="primary" isLoading={busyUid === q.uid} disabled={!!busyUid} onClick={() => review(q, true)}>
                <Check className="w-3.5 h-3.5 mr-1" /> Pass
              </Button>
            )}
            {q.status !== 'not_yet' && (
              <Button
                size="sm"
                variant="outline"
                disabled={!!busyUid}
                onClick={() => {
                  setWritingTo(q.uid);
                  setFeedback('');
                }}
              >
                <X className="w-3.5 h-3.5 mr-1" /> {q.status === 'passed' ? 'Undo' : 'Not yet'}
              </Button>
            )}
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {(Object.keys(QUALIFIER_LINK_LABEL) as QualifierLinkKey[])
          .filter((key) => isHttpsUrl(q.links[key] ?? ''))
          .map((key) => (
            <a
              key={key}
              href={q.links[key]}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-semibold text-blue-700 dark:text-blue-300 hover:underline inline-flex items-center gap-1"
            >
              <ExternalLink className="w-3 h-3" /> {{ everyone: 'Task for everyone', design: 'Figma', page: 'Page', code: 'Code' }[key]}
            </a>
          ))}
      </div>
      {q.feedback && (
        <p className="text-[11px] text-neutral-500 whitespace-pre-wrap break-words">
          {q.status === 'pending' ? 'Sent again after: ' : 'You said: '}{q.feedback}
        </p>
      )}
      {writingTo === q.uid && (
        <div className="space-y-2">
          <textarea
            aria-label={`What ${q.name} should fix`}
            rows={3}
            maxLength={QUALIFIER_FEEDBACK_MAX}
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder="What should they fix? They will see this."
            className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-sm text-neutral-900 dark:text-white"
          />
          <div className="flex gap-2">
            <Button size="sm" variant="primary" disabled={!feedback.trim() || !!busyUid} isLoading={busyUid === q.uid} onClick={() => review(q, false)}>
              Send feedback
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setWritingTo(null)}>Cancel</Button>
          </div>
        </div>
      )}
    </li>
  );

  const groups = {
    pending: (list ?? []).filter((q) => q.status === 'pending').sort((a, b) => a.submittedAt.localeCompare(b.submittedAt)),
    passed: (list ?? []).filter((q) => q.status === 'passed'),
    not_yet: (list ?? []).filter((q) => q.status === 'not_yet'),
  };
  // Every team needs both roles, so this shows early if one is running short.
  const balance = CAMPAIGN_ROLES.map((r) => ({ r, n: groups.passed.filter((q) => q.role === r).length }))
    .filter(({ r, n }) => r !== 'other' || n > 0)
    .map(({ r, n }) => `${n} ${r === 'other' ? 'other' : ROLE_LABEL[r].toLowerCase() + (n === 1 ? '' : 's')}`)
    .join(', ');

  return (
    <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-4">
      <div>
        <h3 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2">
          <ClipboardCheck className="w-4 h-4" /> Qualifiers for {campaign.title}
        </h3>
        <p className="text-xs text-neutral-500">
          {stage === 'open'
            ? `Students can send work until ${new Date(campaign.qualifierClosesAt).toLocaleString()}. Everyone you pass can compete.`
            : stage === 'closed'
            ? 'The qualifier has closed. Review what is left before teams lock.'
            : 'This campaign isn’t open, so results can’t change.'}
        </p>
      </div>
      {failed ? (
        <p className="text-xs text-red-600 dark:text-red-400">Qualifiers couldn’t be loaded. Refresh the page to try again.</p>
      ) : !list ? (
        <p className="text-xs text-neutral-500">Loading qualifiers...</p>
      ) : list.length === 0 ? (
        <p className="text-xs text-neutral-500">Nobody has sent a qualifier yet.</p>
      ) : (
        <>
          <section>
            <h4 className="text-xs font-bold text-neutral-700 dark:text-neutral-300">To review ({groups.pending.length})</h4>
            {groups.pending.length > 0 ? <ul>{groups.pending.map(row)}</ul> : <p className="pt-1 text-xs text-neutral-500">All caught up.</p>}
          </section>
          {groups.passed.length > 0 && (
            <details>
              <summary className="text-xs font-bold text-neutral-700 dark:text-neutral-300 cursor-pointer">Passed ({groups.passed.length}): {balance}</summary>
              <ul>{groups.passed.map(row)}</ul>
            </details>
          )}
          {groups.not_yet.length > 0 && (
            <details>
              <summary className="text-xs font-bold text-neutral-700 dark:text-neutral-300 cursor-pointer">Not yet ({groups.not_yet.length})</summary>
              <ul>{groups.not_yet.map(row)}</ul>
            </details>
          )}
        </>
      )}
    </div>
  );
}
