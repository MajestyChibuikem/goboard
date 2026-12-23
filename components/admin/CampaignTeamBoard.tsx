import React, { useEffect, useMemo, useState } from 'react';
import { Shuffle, Split, Users } from 'lucide-react';
import type { Campaign } from '../../shared/campaigns';
import {
  checkTeam,
  suggestTeams,
  teamStage,
  teamUnits,
  type CampaignPlayer,
  type CampaignTeam,
  type TeamUnit,
} from '../../shared/campaignTeams';
import { subscribeToCampaignTeamBoard } from '../../services/firestoreService';
import { campaignTeamAction } from '../../services/xpClient';
import { useToast } from '../Toast';
import { useNow } from '../CampaignCountdown';
import { MemberList } from '../campaignHub/EntryExtras';
import { Button } from '../Button';

const flat = (units: TeamUnit[]) => units.flatMap((u) => u.members);

/** Who signed up for a team campaign, and pairing up whoever has no complete team once teams lock. */
export function CampaignTeamBoard({ campaign }: { campaign: Campaign }) {
  const { toast } = useToast();
  const now = useNow(30_000);
  const [board, setBoard] = useState<{ players: CampaignPlayer[]; teams: CampaignTeam[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [suggested, setSuggested] = useState<TeamUnit[][] | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setBoard(null);
    setFailed(false);
    return subscribeToCampaignTeamBoard(campaign.id, setBoard, () => setFailed(true));
  }, [campaign.id]);

  const stage = teamStage(campaign, now);
  const units = useMemo(() => (board ? teamUnits(board.players, board.teams) : []), [board]);
  const complete = units.filter((u) => checkTeam(u.members, campaign) === null);
  const waiting = units.filter((u) => !complete.includes(u));
  // Someone else may have paired them meanwhile.
  const chosen = units.filter((u) => picked.includes(u.id));
  const problem = chosen.length < 2 ? 'Tick two or more to put them on one team.' : checkTeam(flat(chosen), campaign)?.replace(', including you. Yours has', '. This one has').replace('Your team', 'The team');

  const run = async (work: () => Promise<string>) => {
    setBusy(true);
    try {
      toast(await work(), 'success');
    } catch (err: any) {
      toast(err?.message || 'That did not work. Please try again.', 'error');
    } finally {
      setBusy(false);
      setPicked([]);
      setSuggested(null);
    }
  };
  const make = (group: TeamUnit[]) =>
    campaignTeamAction({ action: 'team_admin_make', campaignId: campaign.id, uids: flat(group).map((m) => m.uid) });

  const row = (u: TeamUnit, canSplit: boolean) => (
    <li key={u.id} className="flex items-center gap-3 py-2 border-b border-neutral-100 dark:border-neutral-800 last:border-0">
      {stage === 'locked' && (
        <input
          type="checkbox"
          aria-label={`Pick ${u.members.map((m) => m.name).join(', ')}`}
          checked={picked.includes(u.id)}
          onChange={(e) => setPicked((p) => (e.target.checked ? [...p, u.id] : p.filter((id) => id !== u.id)))}
        />
      )}
      <div className="flex-1 min-w-0"><MemberList members={u.members} /></div>
      {canSplit && stage === 'locked' && (
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            window.confirm('Split this team? Its members go back on the list, and are told.') &&
            run(async () => {
              await campaignTeamAction({ action: 'team_admin_split', teamId: u.id });
              return 'Team split.';
            })
          }
          className="shrink-0 text-[11px] font-semibold text-neutral-500 hover:text-red-500 inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
        >
          <Split className="w-3 h-3" /> Split
        </button>
      )}
    </li>
  );

  return (
    <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2">
            <Users className="w-4 h-4" /> Teams for {campaign.title}
          </h3>
          <p className="text-xs text-neutral-500">
            {stage === 'forming'
              ? `Students form teams until ${new Date(campaign.teamsLockAt).toLocaleString()}. After that you can pair up the rest here.`
              : stage === 'locked'
              ? 'Teams are locked. Pair up everyone without a complete team so they can enter.'
              : 'Entries have closed, so teams can’t change.'}
          </p>
        </div>
        {stage === 'locked' && waiting.length > 0 && (
          <Button size="sm" variant="outline" disabled={busy} onClick={() => setSuggested(suggestTeams(units, campaign))}>
            <Shuffle className="w-3.5 h-3.5 mr-1" /> Suggest teams
          </Button>
        )}
      </div>

      {failed ? (
        <p className="text-xs text-red-600 dark:text-red-400">Teams couldn’t be loaded. Refresh the page to try again.</p>
      ) : !board ? (
        <p className="text-xs text-neutral-500">Loading teams...</p>
      ) : units.length === 0 ? (
        <p className="text-xs text-neutral-500">Nobody has signed up yet.</p>
      ) : (
        <>
          {suggested && (
            <div className="p-4 rounded-xl border border-blue-300 dark:border-blue-800 space-y-3">
              {suggested.length === 0 ? (
                <p className="text-xs text-neutral-600 dark:text-neutral-400">
                  No teams can be made with the roles left. Every team needs a designer and a front-end developer.
                </p>
              ) : (
                <>
                  <div className="text-xs font-bold text-neutral-900 dark:text-white">Suggested teams</div>
                  {suggested.map((g) => (
                    <MemberList key={g.map((u) => u.id).join()} members={flat(g)} />
                  ))}
                  {waiting.filter((u) => !suggested.flat().includes(u)).length > 0 && (
                    <p className="text-[11px] text-neutral-500">
                      No place found for {flat(waiting.filter((u) => !suggested.flat().includes(u))).map((m) => m.name).join(', ')}.
                    </p>
                  )}
                </>
              )}
              <div className="flex gap-2">
                {suggested.length > 0 && (
                  <Button
                    size="sm"
                    variant="primary"
                    isLoading={busy}
                    onClick={() =>
                      run(async () => {
                        for (const g of suggested) await make(g);
                        return `${suggested.length} team${suggested.length === 1 ? '' : 's'} made. Everyone on them has been told.`;
                      })
                    }
                  >
                    Make {suggested.length === 1 ? 'this team' : `these ${suggested.length} teams`}
                  </Button>
                )}
                <Button size="sm" variant="ghost" onClick={() => setSuggested(null)}>Cancel</Button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-6 gap-y-4">
            <div>
              <div className="text-xs font-bold text-neutral-700 dark:text-neutral-300">Without a complete team ({flat(waiting).length} {flat(waiting).length === 1 ? 'person' : 'people'})</div>
              <ul>{waiting.map((u) => row(u, u.members.length > 1))}</ul>
            </div>
            <div>
              <div className="text-xs font-bold text-neutral-700 dark:text-neutral-300">Complete teams ({complete.length})</div>
              <ul>{complete.map((u) => row(u, true))}</ul>
            </div>
          </div>

          {stage === 'locked' && picked.length > 0 && (
            <div className="flex flex-wrap items-center gap-3">
              <Button
                size="sm"
                variant="primary"
                disabled={!!problem}
                isLoading={busy}
                onClick={() =>
                  run(async () => {
                    await make(chosen);
                    return 'Team made. Everyone on it has been told.';
                  })
                }
              >
                Make one team
              </Button>
              {problem && <span className="text-xs text-neutral-500">{problem}</span>}
            </div>
          )}
        </>
      )}
    </div>
  );
}
