import React from 'react';
import { Plus, X } from 'lucide-react';
import type { Campaign } from '../../shared/campaigns';
import { CAMPAIGN_ROLES, ROLE_LABEL, teamRuleText, type CampaignRole } from '../../shared/campaignTeams';
import type { TeammateRow } from './useCampaignEntryForm';

const inputCls =
  'w-full min-w-0 px-3 sm:px-4 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-sm';

function RoleSelect({ value, onChange, label }: { value: CampaignRole; onChange: (r: CampaignRole) => void; label: string }) {
  return (
    <select aria-label={label} className={`${inputCls} cursor-pointer`} value={value} onChange={(e) => onChange(e.target.value as CampaignRole)}>
      {CAMPAIGN_ROLES.map((r) => (
        // Short enough to fit half a phone screen
        <option key={r} value={r}>{r === 'frontend' ? 'Front-end dev' : ROLE_LABEL[r]}</option>
      ))}
    </select>
  );
}

/** Who is on the team and what each person does, for campaigns that take teams. */
export function TeamFields({
  campaign,
  myName,
  myRole,
  setMyRole,
  teammates,
  setTeammates,
}: {
  campaign: Campaign;
  myName: string;
  myRole: CampaignRole;
  setMyRole: (r: CampaignRole) => void;
  teammates: TeammateRow[];
  setTeammates: (rows: TeammateRow[]) => void;
}) {
  const change = (i: number, patch: Partial<TeammateRow>) =>
    setTeammates(teammates.map((t, j) => (j === i ? { ...t, ...patch } : t)));

  return (
    <fieldset className="space-y-2">
      <legend className="text-xs font-bold text-neutral-700 dark:text-neutral-300">Your team</legend>
      <p className="text-[11px] text-neutral-500">
        {teamRuleText(campaign)}. {campaign.minXp > 0 ? `Everyone needs ${campaign.minXp} XP.` : ''} One person enters for the whole team.
      </p>

      <div className="grid grid-cols-[1fr_1fr_2rem] gap-2 items-center">
        <div className={`${inputCls} truncate bg-neutral-50 dark:bg-neutral-950 text-neutral-600 dark:text-neutral-400`}>{myName} (you)</div>
        <RoleSelect label="Your role" value={myRole} onChange={setMyRole} />
        <span />
        {teammates.map((t, i) => (
          <React.Fragment key={i}>
            <input
              type="text"
              aria-label={`Teammate ${i + 1}: GoBoard handle`}
              value={t.handle}
              onChange={(e) => change(i, { handle: e.target.value })}
              placeholder="@their_handle"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              className={inputCls}
            />
            <RoleSelect label={`Teammate ${i + 1}: role`} value={t.role} onChange={(role) => change(i, { role })} />
            {teammates.length + 1 > campaign.minTeamSize ? (
              <button
                type="button"
                aria-label={`Remove teammate ${i + 1}`}
                onClick={() => setTeammates(teammates.filter((_, j) => j !== i))}
                className="p-2 text-neutral-400 hover:text-red-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            ) : (
              <span />
            )}
          </React.Fragment>
        ))}
      </div>

      {teammates.length + 1 < campaign.maxTeamSize && (
        <button
          type="button"
          onClick={() => setTeammates([...teammates, { handle: '', role: 'other' }])}
          className="text-xs font-semibold text-neutral-600 dark:text-neutral-300 inline-flex items-center gap-1 cursor-pointer"
        >
          <Plus className="w-3 h-3" /> Add teammate
        </button>
      )}
    </fieldset>
  );
}
