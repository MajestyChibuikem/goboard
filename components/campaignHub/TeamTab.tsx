import React, { useState } from 'react';
import { ArrowRight, Check, Clock, Loader2, UserPlus, X } from 'lucide-react';
import { needsQualifier, type Campaign } from '../../shared/campaigns';
import {
  CAMPAIGN_ROLES,
  checkTeam,
  missingRoles,
  ROLE_LABEL,
  teamRuleText,
  type CampaignRole,
} from '../../shared/campaignTeams';
import type { CampaignHub } from './useCampaignHub';
import { LockedCampaignVault } from './LockedCampaignVault';
import { MemberList } from './EntryExtras';
import { QualifierPanel } from './QualifierPanel';
import { cardCls, inputCls, primaryCls, quietCls } from './teamStyles';

function RoleSelect({ value, onChange, label }: { value: CampaignRole; onChange: (r: CampaignRole) => void; label: string }) {
  return (
    <select aria-label={label} className={`${inputCls} cursor-pointer`} value={value} onChange={(e) => onChange(e.target.value as CampaignRole)}>
      {CAMPAIGN_ROLES.map((r) => (
        <option key={r} value={r}>{ROLE_LABEL[r]}</option>
      ))}
    </select>
  );
}

/** Pass the qualifier if there is one, then sign up, invite teammates and answer invitations, until teams lock. */
export function TeamTab({ hub, campaign }: { hub: CampaignHub; campaign: Campaign }) {
  const { isCampaignUnlocked, setActiveTab, teamState, phase } = hub;
  const { stage, mine, loadFailed, busy, act, readyTeam } = teamState;
  const [role, setRole] = useState<CampaignRole>('designer');
  const [handle, setHandle] = useState('');
  const [guestRole, setGuestRole] = useState<CampaignRole>('frontend');

  if (!isCampaignUnlocked) return <LockedCampaignVault hub={hub} />;

  const lockText = campaign.teamsLockAt ? new Date(campaign.teamsLockAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '';
  const intro = (
    <div>
      <h3 className="text-lg font-extrabold text-neutral-900 dark:text-white">Your team</h3>
      <p className="text-xs text-neutral-500 dark:text-neutral-400">{teamRuleText(campaign)}.</p>
      {stage === 'forming' && (
        <p className="mt-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 shrink-0" /> Teams lock {lockText}
        </p>
      )}
    </div>
  );
  const page = (children: React.ReactNode) => (
    <div className="space-y-4 max-w-2xl mx-auto">
      {intro}
      {children}
    </div>
  );
  const note = (text: string) => page(<div className={`${cardCls} text-xs text-neutral-600 dark:text-neutral-400`}>{text}</div>);

  if (stage === 'over') return note(phase === 'judging' || phase === 'closed' ? 'Entries have closed, so teams can’t change.' : 'This campaign isn’t taking teams right now.');
  if (loadFailed) return note('Your team couldn’t be loaded. Check your connection, then close this window and open it again.');
  if (!mine) {
    return page(
      <div className="p-6 flex justify-center">
        <Loader2 className="w-5 h-5 animate-spin text-neutral-400" aria-label="Loading your team" />
      </div>
    );
  }

  const { player, team, invitations, qualifier } = mine;
  const mustQualify = needsQualifier(campaign);
  if (mustQualify && qualifier?.status !== 'passed') {
    return page(
      <QualifierPanel
        // A new result starts the form again from what was stored.
        key={`${qualifier?.status}-${qualifier?.submittedAt}`}
        campaign={campaign}
        qualifier={qualifier}
        teamState={teamState}
        now={hub.now}
      />
    );
  }
  const members = team?.members ?? (player ? [player] : []);
  const invites = team?.invites ?? [];

  if (stage === 'locked') {
    if (readyTeam) {
      return page(
        <div className={cardCls}>
          <div className="text-sm font-bold text-neutral-900 dark:text-white">Teams are locked, and yours is ready</div>
          <MemberList members={readyTeam.members} />
          <button type="button" className={primaryCls} onClick={() => setActiveTab('upload')}>
            {phase === 'open' ? 'Submit your entry' : 'See the entry form'} <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      );
    }
    return note(
      player
        ? 'Teams are locked and yours isn’t complete. An admin is pairing people up, and you’ll get a notification when your team is ready.'
        : 'Teams are locked, so sign-ups for this campaign have closed.'
    );
  }

  const together = members.length > 1;
  const everyone = [...members, ...invites];
  const needed = missingRoles(members).map((r) => ROLE_LABEL[r].toLowerCase());
  const isComplete = !!player && checkTeam(members, campaign) === null;

  return page(
    <>
      {invitations.map((t) => {
        const asked = t.invites.find((m) => m.uid === hub.user?.uid);
        return (
          <div key={t.id} className={`${cardCls} border-blue-300 dark:border-blue-800`}>
            <div className="text-sm font-bold text-neutral-900 dark:text-white">
              {t.members[0]?.name ?? 'A student'} invited you to their team{asked ? ` as ${ROLE_LABEL[asked.role].toLowerCase()}` : ''}
            </div>
            <MemberList members={t.members} />
            {together && <p className="text-[11px] text-neutral-500">You’re already on a team. Leave it first if you’d rather join this one.</p>}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={primaryCls}
                disabled={busy || together}
                onClick={() => act({ action: 'team_respond', teamId: t.id, accept: true }, 'You’re on the team!')}
              >
                <Check className="w-3.5 h-3.5" /> Accept
              </button>
              <button
                type="button"
                className={quietCls}
                disabled={busy}
                onClick={() => act({ action: 'team_respond', teamId: t.id, accept: false }, 'Invitation declined.')}
              >
                <X className="w-3.5 h-3.5" /> Decline
              </button>
            </div>
          </div>
        );
      })}

      {!player ? (
        <form
          className={cardCls}
          onSubmit={(e) => {
            e.preventDefault();
            void act({ action: 'team_join', campaignId: campaign.id, role }, 'You’re signed up!');
          }}
        >
          <div className="text-sm font-bold text-neutral-900 dark:text-white">Sign up to compete</div>
          <p className="text-xs text-neutral-600 dark:text-neutral-400">
            {mustQualify ? `You qualified as ${ROLE_LABEL[qualifier!.role].toLowerCase()}.` : 'Choose what you’ll do.'} Then invite teammates, or stay on the list and we’ll pair you up after teams lock.
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            {!mustQualify && <RoleSelect label="Your role" value={role} onChange={setRole} />}
            <button type="submit" className={`${primaryCls} shrink-0`} disabled={busy}>Sign up</button>
          </div>
        </form>
      ) : (
        <div className={cardCls}>
          <div className="text-sm font-bold text-neutral-900 dark:text-white">
            {isComplete ? 'Your team is complete' : together ? 'Your team so far' : mustQualify ? 'You qualified! You’re signed up' : 'You’re signed up'}
          </div>
          <MemberList members={members} />
          {!isComplete && (
            <p className="text-xs text-neutral-600 dark:text-neutral-400">
              {needed.length > 0 ? `Still needed: ${needed.join(' and ')}. ` : ''}If your team isn’t complete when teams lock, an admin will pair you up.
            </p>
          )}

          {invites.length > 0 && (
            <ul className="space-y-1.5">
              {invites.map((m) => (
                <li key={m.uid} className="flex items-center justify-between gap-2 text-xs text-neutral-600 dark:text-neutral-400">
                  <span className="min-w-0 break-words">
                    <span className="font-semibold text-neutral-900 dark:text-white">{m.name}</span> · {ROLE_LABEL[m.role]} · hasn’t answered yet
                  </span>
                  <button
                    type="button"
                    className="shrink-0 font-semibold hover:text-red-500 cursor-pointer disabled:opacity-60"
                    disabled={busy}
                    onClick={() => act({ action: 'team_cancel_invite', campaignId: campaign.id, uid: m.uid }, 'Invitation cancelled.')}
                  >
                    Cancel
                  </button>
                </li>
              ))}
            </ul>
          )}

          {everyone.length < campaign.maxTeamSize && (
            <form
              className="pt-3 border-t border-neutral-100 dark:border-neutral-800 space-y-2"
              onSubmit={async (e) => {
                e.preventDefault();
                if (await act({ action: 'team_invite', campaignId: campaign.id, handle, role: guestRole }, 'Invitation sent.')) setHandle('');
              }}
            >
              <div className="text-xs font-bold text-neutral-700 dark:text-neutral-300">Invite a teammate</div>
              <div className={`grid grid-cols-1 gap-2 ${mustQualify ? 'sm:grid-cols-[1fr_auto]' : 'sm:grid-cols-[1fr_1fr_auto]'}`}>
                <input
                  type="text"
                  aria-label="Teammate's GoBoard handle"
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  placeholder="@their_handle"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  className={inputCls}
                />
                {!mustQualify && <RoleSelect label="Teammate's role" value={guestRole} onChange={setGuestRole} />}
                <button type="submit" className={primaryCls} disabled={busy || !handle.trim()}>
                  <UserPlus className="w-3.5 h-3.5" /> Invite
                </button>
              </div>
              <p className="text-[11px] text-neutral-500">
                {mustQualify
                  ? 'They need to have passed the qualifier too, and join in the role they passed in. They choose whether to accept.'
                  : `They choose whether to accept.${campaign.minXp > 0 ? ` Everyone needs ${campaign.minXp} XP.` : ''}`}
              </p>
            </form>
          )}

          <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 flex flex-wrap gap-2">
            {together && (
              <button
                type="button"
                className={quietCls}
                disabled={busy}
                onClick={() => window.confirm('Leave this team? You stay signed up.') && act({ action: 'team_leave', campaignId: campaign.id }, 'You left the team.')}
              >
                Leave team
              </button>
            )}
            <button
              type="button"
              className={quietCls}
              disabled={busy}
              onClick={() =>
                window.confirm(together ? 'Drop out of this campaign? You also leave your team.' : 'Drop out of this campaign?') &&
                act({ action: 'team_leave', campaignId: campaign.id, withdraw: true }, 'You’re no longer signed up.')
              }
            >
              Drop out
            </button>
          </div>
        </div>
      )}
    </>
  );
}
