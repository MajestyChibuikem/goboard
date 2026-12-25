import React, { useEffect, useState } from 'react';
import { ExternalLink, Gavel, Github, Trophy } from 'lucide-react';
import { rubricTotal, type Campaign } from '../../shared/campaigns';
import {
  checkPoints,
  entryPeople,
  formatPoints,
  judgesDiffer,
  judgingStage,
  rankEntries,
  sameRubric,
  SCORE_COMMENT_MAX,
  type EntryScore,
  type RankedEntry,
} from '../../shared/campaignScores';
import { entryNames } from '../../shared/campaignTeams';
import type { CampaignSubmission } from '../../types';
import { subscribeToCampaignScores } from '../../services/firestoreService';
import { scoreEntry } from '../../services/xpClient';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../Toast';
import { useNow } from '../CampaignCountdown';
import { Button } from '../Button';
import { EntryAppLink, EntryChanges, MemberList } from '../campaignHub/EntryExtras';
import type { CampaignEntriesState } from './useCampaignEntries';

const linkCls = 'text-xs font-semibold text-blue-700 dark:text-blue-300 hover:underline inline-flex items-center gap-1';

/** Admins score entries against the rubric here, and see them ranked by average. */
export function CampaignJudgingBoard({ campaign, entries }: { campaign: Campaign; entries: CampaignEntriesState }) {
  const { user } = useAuth();
  const now = useNow(30_000);
  const [scores, setScores] = useState<EntryScore[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => subscribeToCampaignScores(campaign.id, setScores, () => setFailed(true)), [campaign.id]);

  const stage = judgingStage(campaign, now);
  const judged = entries.campaignSubmissions.filter(
    (s) => s.campaignId === campaign.id && (s.status === 'approved' || s.status === 'winner')
  );
  const waiting = entries.campaignSubmissions.filter((s) => s.campaignId === campaign.id && s.status === 'pending').length;
  const rows = rankEntries(campaign.rubric, judged, scores ?? []);
  const scored = rows.filter((r) => r.result).length;
  const outdated = rows.flatMap((r) => r.scores).filter((s) => !sameRubric(campaign.rubric, s.rubric)).length;

  const row = ({ entry, scores: given, result, rank }: RankedEntry<CampaignSubmission>) => {
    const mine = given.find((s) => s.judgeUid === user?.uid);
    const onIt = !!user && entryPeople({ ...entry, memberUids: entry.members.map((m) => m.uid) }).includes(user.uid);
    const names = entryNames(entry);
    return (
      <li key={entry.id} className="py-3 border-b border-neutral-100 dark:border-neutral-800 last:border-0 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-6 shrink-0 text-center text-sm font-extrabold text-neutral-900 dark:text-white">{rank ?? '–'}</span>
            <div className="min-w-0">
              <div className="text-xs font-bold text-neutral-900 dark:text-white break-words">
                {names}
                {entry.status === 'winner' && (
                  <span className="ml-2 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-amber-400 text-neutral-950">Winner</span>
                )}
              </div>
              <div className="text-[11px] text-neutral-500">
                {result ? (
                  <>
                    <span className="font-bold text-neutral-900 dark:text-white">{formatPoints(result.total)}</span> of {result.max}
                    {result.judges === 1 ? ', 1 judge' : `, average of ${result.judges} judges`}
                  </>
                ) : (
                  'Not scored yet'
                )}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {onIt ? (
              <span className="text-[11px] text-neutral-500">You’re on this entry, so you can’t score it.</span>
            ) : (
              stage === 'open' &&
              openId !== entry.id && (
                <Button size="sm" variant={mine ? 'outline' : 'primary'} onClick={() => setOpenId(entry.id)}>
                  {mine ? 'Change my score' : 'Score'}
                </Button>
              )
            )}
            {stage === 'open' && result && entry.status === 'approved' && (
              <Button
                size="sm"
                variant="outline"
                isLoading={entries.campaignProcessingId === entry.id}
                onClick={() => entries.handleCrownCampaignWinner(entry.id)}
              >
                <Trophy className="w-3.5 h-3.5 mr-1" /> Crown Winner
              </Button>
            )}
          </div>
        </div>
        {openId === entry.id && stage === 'open' && (
          <ScoreForm campaign={campaign} entry={entry} names={names} mine={mine} onDone={() => setOpenId(null)} />
        )}
        {given.length > 0 && (
          <details className="pl-9">
            <summary className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 cursor-pointer">See the scores</summary>
            {result && (
              <ul className="mt-2 space-y-1 max-w-md">
                {result.lines.map((line, i) => (
                  <li key={i} className="flex justify-between gap-3 text-[11px] text-neutral-600 dark:text-neutral-400">
                    <span className="min-w-0 break-words">{line.label}</span>
                    <span className="shrink-0 font-semibold text-neutral-900 dark:text-white">
                      {formatPoints(line.average)} of {line.max}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <ul className="mt-2 space-y-1.5">
              {given.map((s) => (
                <li key={s.judgeUid} className="text-[11px] text-neutral-600 dark:text-neutral-400 whitespace-pre-wrap break-words">
                  <span className="font-bold text-neutral-900 dark:text-white">{s.judgeName}</span>
                  {sameRubric(campaign.rubric, s.rubric)
                    ? ` gave ${formatPoints(s.points.reduce((a, b) => a + b, 0))}`
                    : ' scored the old rubric, so this doesn’t count'}
                  {s.comment && `: ${s.comment}`}
                </li>
              ))}
            </ul>
          </details>
        )}
      </li>
    );
  };

  return (
    <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-4">
      <div>
        <h3 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2">
          <Gavel className="w-4 h-4" /> Judging for {campaign.title}
        </h3>
        <p className="text-xs text-neutral-500">
          {stage === 'open'
            ? 'Score each entry against the rubric. Only admins see scores until you end the campaign. Then each team sees its own average and comments, without the judges’ names.'
            : stage === 'final'
            ? 'This campaign has ended, so scores can’t change. Each team can see its own.'
            : 'Scoring starts when entries close.'}
        </p>
      </div>
      {outdated > 0 && (
        <p className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 text-xs text-amber-800 dark:text-amber-300">
          The rubric changed after {outdated} score{outdated === 1 ? ' was' : 's were'} given, so {outdated === 1 ? 'it doesn’t' : 'they don’t'} count.{' '}
          {stage === 'open' ? 'Score those entries again, or put the rubric back.' : 'Put the rubric back to count them.'}
        </p>
      )}
      {stage === 'early' ? null : campaign.rubric.length === 0 ? (
        <p className="text-xs text-neutral-500">This campaign has no rubric. Add one above to score its entries.</p>
      ) : failed ? (
        <p className="text-xs text-red-600 dark:text-red-400">Scores couldn’t be loaded. Refresh the page to try again.</p>
      ) : !scores ? (
        <p className="text-xs text-neutral-500">Loading scores...</p>
      ) : (
        <>
          {stage === 'open' && waiting > 0 && (
            <p className="text-xs text-neutral-600 dark:text-neutral-400">
              {waiting} {waiting === 1 ? 'entry is' : 'entries are'} waiting for approval below. Only approved entries can be scored.
            </p>
          )}
          {rows.length === 0 ? (
            <p className="text-xs text-neutral-500">No approved entries to score.</p>
          ) : (
            <section>
              <h4 className="text-xs font-bold text-neutral-700 dark:text-neutral-300">
                {scored} of {rows.length} scored
              </h4>
              {judgesDiffer(campaign.rubric, rows) && (
                <p className="pt-1 text-xs text-amber-700 dark:text-amber-300">
                  These entries were scored by different admins, so one strict or generous judge can change the order. It’s fairest when the same admins score every entry.
                </p>
              )}
              <ol>{rows.map(row)}</ol>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function ScoreForm({
  campaign,
  entry,
  names,
  mine,
  onDone,
}: {
  campaign: Campaign;
  entry: CampaignSubmission;
  names: string;
  mine?: EntryScore;
  onDone: () => void;
}) {
  const { toast } = useToast();
  // The rubric on screen when they started. The server refuses the score if it has changed.
  const [rubric, setRubric] = useState(campaign.rubric);
  const [values, setValues] = useState<string[]>(() =>
    rubric.map((_, i) => (mine && sameRubric(rubric, mine.rubric) ? String(mine.points[i] ?? '') : ''))
  );
  const [comment, setComment] = useState(mine?.comment ?? '');
  const [busy, setBusy] = useState(false);

  const points = values.map((v) => (v.trim() === '' ? NaN : Number(v)));
  const total = points.reduce((sum, n) => sum + (Number.isFinite(n) ? n : 0), 0);
  const { error } = checkPoints(rubric, points);
  const started = values.some((v) => v.trim() !== '');

  const changed = !sameRubric(campaign.rubric, rubric);
  /** Keeps the points for lines that stayed the same. */
  const showNewRubric = () => {
    setValues(
      campaign.rubric.map((line) => values[rubric.findIndex((r) => r.label === line.label && r.points === line.points)] ?? '')
    );
    setRubric(campaign.rubric);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (error || busy || changed) return;
    setBusy(true);
    try {
      await scoreEntry({ submissionId: entry.id, rubric, points, comment });
      toast(`You gave ${names} ${formatPoints(total)} of ${rubricTotal(rubric)}.`, 'success');
      onDone();
    } catch (err: any) {
      toast(err?.message || 'Your score was not saved. Please try again.', 'error');
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} noValidate className="p-3 sm:p-4 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 space-y-3">
      <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed break-words">{entry.pitchSummary}</p>
      <MemberList members={entry.members} />
      <EntryChanges entry={entry} />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <EntryAppLink entry={entry} />
        <a href={entry.figmaUrl} target="_blank" rel="noopener noreferrer" className={linkCls}>
          <ExternalLink className="w-3 h-3" /> Design
        </a>
        <a href={entry.repoUrl} target="_blank" rel="noopener noreferrer" className={linkCls}>
          <Github className="w-3 h-3" /> Code
        </a>
        <span className="text-[11px] text-neutral-500">
          {entry.likes} student vote{entry.likes === 1 ? '' : 's'}
        </span>
      </div>
      <div className="space-y-2">
        {rubric.map((line, i) => (
          <label key={i} className="flex items-center justify-between gap-3 text-xs text-neutral-700 dark:text-neutral-300">
            <span className="min-w-0 break-words">{line.label}</span>
            <span className="flex items-center gap-2 shrink-0">
              <input
                type="number"
                inputMode="decimal"
                min={0}
                max={line.points}
                step="any"
                value={values[i]}
                onChange={(e) => setValues((all) => all.map((v, j) => (j === i ? e.target.value : v)))}
                className="w-20 px-2 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-sm text-right text-neutral-900 dark:text-white"
              />
              <span className="w-12 text-neutral-500">of {line.points}</span>
            </span>
          </label>
        ))}
        <div className="flex justify-between gap-3 pt-2 border-t border-neutral-200 dark:border-neutral-800 text-xs font-bold text-neutral-900 dark:text-white">
          <span>Total</span>
          <span>
            {formatPoints(total)} of {rubricTotal(rubric)}
          </span>
        </div>
      </div>
      <textarea
        aria-label={`Comment for ${names}`}
        rows={3}
        maxLength={SCORE_COMMENT_MAX}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder="What worked, and what would make it better? (optional) The team reads this when the campaign ends."
        className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-sm text-neutral-900 dark:text-white"
      />
      {changed && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-amber-700 dark:text-amber-300">
          The rubric changed while you were scoring.
          <Button type="button" size="sm" variant="outline" onClick={showNewRubric}>
            Show the new rubric
          </Button>
        </div>
      )}
      {error && started && !changed && <p className="text-[11px] text-amber-700 dark:text-amber-300">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" variant="primary" disabled={!!error || busy || changed} isLoading={busy}>
          Save score
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
