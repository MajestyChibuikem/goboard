import React, { useState } from 'react';
import { Clock, Loader2 } from 'lucide-react';
import type { Campaign } from '../../shared/campaigns';
import {
  QUALIFIER_LINK_LABEL,
  qualifierStage,
  ROLE_LINKS,
  type CampaignQualifier,
  type QualifierLinkKey,
  type QualifierLinks,
} from '../../shared/campaignQualifiers';
import { CAMPAIGN_ROLES, ROLE_LABEL, type CampaignRole } from '../../shared/campaignTeams';
import { SimpleMarkdown } from '../SimpleMarkdown';
import { cardCls, inputCls, primaryCls } from './teamStyles';
import type { CampaignTeamState } from './useCampaignTeam';

const dateText = (iso: string) => new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

/** The qualifier, for students who haven't passed it: the tasks, their links, and the result. */
export function QualifierPanel({
  campaign,
  qualifier,
  teamState,
  now,
}: {
  campaign: Campaign;
  qualifier: CampaignQualifier | null;
  teamState: CampaignTeamState;
  now: number;
}) {
  const { act, busy } = teamState;
  const [role, setRole] = useState<CampaignRole>(qualifier?.role ?? 'designer');
  const [links, setLinks] = useState<QualifierLinks>(qualifier?.links ?? {});
  const open = qualifierStage(campaign, now) === 'open';
  const status = qualifier?.status;

  const heading = !qualifier
    ? open ? 'Pass the qualifier to compete' : 'The qualifier has closed'
    : status === 'pending'
    ? 'Your qualifier is being reviewed'
    : open ? 'Your qualifier needs changes' : 'You didn’t qualify this time';
  const detail = !qualifier
    ? open ? 'Everyone who passes competes. Do the task for everyone and the one for your role, then send the links.' : 'New qualifiers can’t be sent for this campaign any more.'
    : status === 'pending'
    ? `You’ll get a notification with the result.${open ? ' You can still change your links below.' : ''}`
    : open ? 'Fix what’s below and send it again before the qualifier closes.' : 'Thank you for taking part. Here is the feedback on your work.';

  const task = (text: string, title: string, keys: QualifierLinkKey[]) => (
    <section className="pt-4 border-t border-neutral-100 dark:border-neutral-800 space-y-3">
      <h4 className="text-xs font-bold text-neutral-900 dark:text-white">{title}</h4>
      <SimpleMarkdown source={text} className="text-xs" />
      {keys.map((key) => (
        <label key={key} className="block space-y-1">
          <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">{QUALIFIER_LINK_LABEL[key]}</span>
          <input
            type="url"
            required
            placeholder="https://"
            className={inputCls}
            value={links[key] ?? ''}
            onChange={(e) => setLinks((l) => ({ ...l, [key]: e.target.value }))}
          />
        </label>
      ))}
    </section>
  );

  return (
    <div className={cardCls}>
      <div className="space-y-1">
        <div className="text-sm font-bold text-neutral-900 dark:text-white">{heading}</div>
        <p className="text-xs text-neutral-600 dark:text-neutral-400">{detail}</p>
        {open && (
          <p className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 shrink-0" /> Qualifier closes {dateText(campaign.qualifierClosesAt)}
          </p>
        )}
      </div>
      {status === 'not_yet' && qualifier?.feedback && (
        <div className="p-3 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-xs text-neutral-800 dark:text-neutral-200 whitespace-pre-wrap break-words">
          {qualifier.feedback}
        </div>
      )}

      {open && (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void act({ action: 'qualifier_submit', campaignId: campaign.id, role, links }, 'Qualifier sent!');
          }}
        >
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">Your role</span>
            <select className={`${inputCls} cursor-pointer`} value={role} onChange={(e) => setRole(e.target.value as CampaignRole)}>
              {CAMPAIGN_ROLES.map((r) => (
                <option key={r} value={r}>{ROLE_LABEL[r]}</option>
              ))}
            </select>
          </label>
          {task(campaign.qualifierTasks.everyone, role === 'other' ? 'Your task' : 'Task 1: everyone', ['everyone'])}
          {role !== 'other' && task(campaign.qualifierTasks[role], `Task 2: ${ROLE_LABEL[role].toLowerCase()}`, ROLE_LINKS[role])}
          <button type="submit" className={`${primaryCls} w-full sm:w-auto`} disabled={busy}>
            {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {qualifier ? 'Send it again' : 'Send my qualifier'}
          </button>
        </form>
      )}
    </div>
  );
}
