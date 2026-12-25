import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, Eye, Pencil, Save, Loader2, Megaphone, Gavel, Lock, Archive, FileEdit, AlertTriangle } from 'lucide-react';
import {
  campaignPhase,
  emptyCampaign,
  rubricTotal,
  slugifyCampaign,
  validateCampaign,
  needsQualifier,
  MAX_CHANGES_LIMIT,
  QUALIFIER_TASK_MAX,
  QUALIFIER_TASKS,
  TEAM_SIZE_MAX,
  TEAM_SIZE_MIN,
  type Campaign,
  type CampaignStatus,
} from '../../shared/campaigns';
import { CampaignQualifierBoard } from './CampaignQualifierBoard';
import { CampaignTeamBoard } from './CampaignTeamBoard';
import { CampaignJudgingBoard } from './CampaignJudgingBoard';
import type { CampaignEntriesState } from './useCampaignEntries';
import { applyPreset, CAMPAIGN_PRESETS, type CampaignPresetId } from '../../shared/campaignPresets';
import {
  subscribeToCampaigns,
  saveCampaign,
  setCampaignStatus,
  countCampaignEntries,
  deleteCampaign,
} from '../../services/firestoreService';
import { useAuth } from '../../contexts/AuthContext';
import { announceCampaignOnServer } from '../../services/xpClient';
import { useToast } from '../Toast';
import { SimpleMarkdown } from '../SimpleMarkdown';
import { CampaignCountdown, PHASE_LABEL } from '../CampaignCountdown';

/** ISO -> value for <input type="datetime-local"> in the admin's own timezone. */
function isoToLocalInput(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const off = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - off).toISOString().slice(0, 16);
}
function localInputToIso(v: string): string {
  if (!v) return '';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString();
}

/** Editable content only, so a fresh updatedAt from the server doesn't count as a change. */
const comparable = ({ updatedAt: _a, updatedBy: _b, ...rest }: Campaign) => JSON.stringify(rest);

const STATUS_STYLE: Record<CampaignStatus, string> = {
  draft: 'bg-neutral-200 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300',
  open: 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300',
  judging: 'bg-blue-500/20 text-blue-700 dark:text-blue-300',
  closed: 'bg-amber-500/20 text-amber-700 dark:text-amber-300',
  archived: 'bg-neutral-100 text-neutral-400 dark:bg-neutral-900 dark:text-neutral-500',
};

const inputCls =
  'w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-sm text-neutral-900 dark:text-white';
const labelCls = 'block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1';

interface Props {
  /** Called with the campaign being edited, so the submissions list can follow it. */
  onSelect?: (campaignId: string | null) => void;
  /** Every campaign's entries, for the judging board. */
  entries: CampaignEntriesState;
}

/**
 * Admin editor for campaigns/{id}: write the brief, set dates and rules, preview it the
 * way students will see it, and move it through draft → open → judging → closed.
 */
export const CampaignEditor: React.FC<Props> = ({ onSelect, entries }) => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Campaign | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [slugTouched, setSlugTouched] = useState(false);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  // Delete confirmation: null = closed; entries = null while counting.
  const [deleting, setDeleting] = useState<{ entries: number | null; withEntries: boolean } | null>(null);

  useEffect(() => subscribeToCampaigns(setCampaigns, { includeHidden: true }), []);

  const sorted = useMemo(
    () =>
      [...campaigns].sort((a, b) => {
        const order: Record<CampaignStatus, number> = { open: 0, judging: 1, draft: 2, closed: 3, archived: 4 };
        return order[a.status] - order[b.status] || (b.closesAt || '').localeCompare(a.closesAt || '');
      }),
    [campaigns]
  );

  const stored = campaigns.find((c) => c.id === selectedId) || null;
  const dirty = !!draft && (isNew || !stored || comparable(draft) !== comparable(stored));
  const errors = draft ? validateCampaign(draft) : [];

  const select = (c: Campaign) => {
    if (dirty && !window.confirm('Discard your unsaved changes?')) return;
    setSelectedId(c.id);
    setDraft({ ...c, rubric: c.rubric.map((r) => ({ ...r })), rewards: [...c.rewards], qualifierTasks: { ...c.qualifierTasks } });
    setIsNew(false);
    setSlugTouched(true);
    setPreview(false);
    setDeleting(null);
    onSelect?.(c.id);
  };

  const startNew = () => {
    if (dirty && !window.confirm('Discard your unsaved changes?')) return;
    const season = Math.max(1, ...campaigns.map((c) => c.season));
    setSelectedId(null);
    setDraft(emptyCampaign(season));
    setIsNew(true);
    setSlugTouched(false);
    setPreview(false);
    setDeleting(null);
    onSelect?.(null);
  };

  const update = (patch: Partial<Campaign>) =>
    setDraft((d) => {
      if (!d) return d;
      const next = { ...d, ...patch };
      if (isNew && !slugTouched && patch.title !== undefined) next.slug = slugifyCampaign(patch.title);
      return next;
    });

  const usePreset = (id: CampaignPresetId) => {
    if (!draft) return;
    const written = draft.briefMarkdown.trim() || draft.rubric.length > 0;
    if (written && !window.confirm('Replace the brief, rubric, qualifier and entry rules with this preset? The title, dates and rewards stay.')) return;
    setDraft(applyPreset(draft, id));
  };

  const save = async () => {
    if (!draft || !profile) return;
    setBusy(true);
    try {
      const id = await saveCampaign(draft, profile.uid, isNew);
      toast(isNew ? 'Campaign created as a draft.' : 'Campaign saved.', 'success');
      setIsNew(false);
      setSelectedId(id);
      setDraft({ ...draft, id });
      onSelect?.(id);
    } catch (err: any) {
      toast(err?.message || 'Could not save the campaign.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const changeStatus = async (status: CampaignStatus, confirmText: string) => {
    if (!draft || !profile || isNew) return;
    if (dirty) {
      toast('Save your changes first.', 'info');
      return;
    }
    if (!window.confirm(confirmText)) return;
    setBusy(true);
    try {
      await setCampaignStatus(draft, status, profile.uid);
      setDraft({ ...draft, status });
      toast(`Campaign is now ${status}.`, 'success');
      if (status === 'open' || status === 'judging' || status === 'closed') void announceCampaignOnServer(draft.id);
    } catch (err: any) {
      toast(err?.message || 'Could not change the status.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const askDelete = async () => {
    if (!draft || isNew) return;
    setDeleting({ entries: null, withEntries: false });
    try {
      const entries = await countCampaignEntries(draft.id);
      setDeleting((d) => (d ? { ...d, entries } : d));
    } catch {
      setDeleting((d) => (d ? { ...d, entries: -1 } : d));
    }
  };

  const confirmDelete = async () => {
    if (!draft || !deleting) return;
    setBusy(true);
    try {
      const removed = await deleteCampaign(draft, { withEntries: deleting.withEntries });
      toast(
        removed ? `Campaign and ${removed} entr${removed === 1 ? 'y' : 'ies'} deleted.` : 'Campaign deleted.',
        'success'
      );
      setDraft(null);
      setSelectedId(null);
      setDeleting(null);
      onSelect?.(null);
    } catch (err: any) {
      toast(err?.message || 'Could not delete the campaign.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const phase = draft ? campaignPhase(draft) : null;

  return (
    <>
    <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden">
      <div className="px-5 py-4 border-b border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-neutral-900 dark:text-white">Campaign editor</h3>
          <p className="text-xs text-neutral-500">
            Write a campaign, set its dates, then publish it. Students only see open, judging and closed campaigns.
          </p>
        </div>
        <button
          type="button"
          onClick={startNew}
          className="px-3 py-2 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> New campaign
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4">
        {/* List */}
        <div className="lg:col-span-1 border-b lg:border-b-0 lg:border-r border-neutral-200 dark:border-neutral-800 max-h-[32rem] overflow-y-auto">
          {sorted.length === 0 && !isNew && (
            <p className="p-4 text-xs text-neutral-500">No campaigns yet. Create one, or run the seed script to import the Prayer Book campaign.</p>
          )}
          {isNew && (
            <div className="px-4 py-3 bg-neutral-50 dark:bg-neutral-800/60 text-xs font-semibold text-neutral-900 dark:text-white">
              {draft?.title || 'Untitled campaign'} <span className="text-neutral-400 font-normal">(new)</span>
            </div>
          )}
          {sorted.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => select(c)}
              className={`w-full text-left px-4 py-3 border-b border-neutral-100 dark:border-neutral-800/70 cursor-pointer ${
                c.id === selectedId ? 'bg-neutral-50 dark:bg-neutral-800/60' : 'hover:bg-neutral-50 dark:hover:bg-neutral-800/30'
              }`}
            >
              <div className="text-xs font-semibold text-neutral-900 dark:text-white truncate">{c.title || c.id}</div>
              <div className="mt-1 flex items-center gap-1.5">
                <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${STATUS_STYLE[c.status]}`}>{c.status}</span>
                <span className="text-[10px] text-neutral-400">S{c.season}</span>
              </div>
            </button>
          ))}
        </div>

        {/* Editor */}
        <div className="lg:col-span-3 p-5">
          {!draft ? (
            <p className="text-sm text-neutral-500">Pick a campaign on the left, or create a new one.</p>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${STATUS_STYLE[draft.status]}`}>{draft.status}</span>
                  {phase && phase !== 'hidden' && (
                    <span className="text-[11px] text-neutral-500">
                      Students see: <strong>{PHASE_LABEL[phase]}</strong>
                    </span>
                  )}
                  {dirty && <span className="text-[11px] font-semibold text-amber-600">Unsaved changes</span>}
                </div>
                <div className="flex items-center gap-1 bg-neutral-100 dark:bg-neutral-800 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setPreview(false)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${!preview ? 'bg-white dark:bg-neutral-900 shadow-2xs' : 'text-neutral-500'}`}
                  >
                    <Pencil className="w-3 h-3" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreview(true)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${preview ? 'bg-white dark:bg-neutral-900 shadow-2xs' : 'text-neutral-500'}`}
                  >
                    <Eye className="w-3 h-3" /> Preview
                  </button>
                </div>
              </div>

              {preview ? (
                <div className="space-y-4">
                  <div className="p-5 rounded-2xl bg-neutral-900 text-white space-y-2">
                    <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-300">Season {draft.season}</div>
                    <h3 className="text-xl font-extrabold">{draft.title || 'Untitled campaign'}</h3>
                    {draft.tagline && <p className="text-sm text-neutral-300">{draft.tagline}</p>}
                    {phase !== 'hidden' && <CampaignCountdown campaign={draft} className="text-xs text-neutral-300" />}
                  </div>
                  <div className="p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800">
                    {draft.briefMarkdown.trim() ? <SimpleMarkdown source={draft.briefMarkdown} /> : <p className="text-sm text-neutral-400">No brief yet.</p>}
                  </div>
                  {draft.rubric.length > 0 && (
                    <div className="p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-2 text-xs">
                      <div className="font-bold text-neutral-900 dark:text-white">{rubricTotal(draft.rubric)}-Point Rubric</div>
                      {draft.rubric.map((r, i) => (
                        <div key={i} className="flex justify-between">
                          <span>{r.label}</span>
                          <span className="font-mono font-semibold">{r.points} pts</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  {draft.status === 'draft' && (
                    <div>
                      <div className={labelCls}>Start from a preset</div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {CAMPAIGN_PRESETS.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => usePreset(p.id)}
                            className="p-3 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:border-neutral-400 dark:hover:border-neutral-500 text-left cursor-pointer"
                          >
                            <div className="text-xs font-bold text-neutral-900 dark:text-white">{p.name}</div>
                            <div className="mt-0.5 text-[11px] text-neutral-500">{p.summary}</div>
                          </button>
                        ))}
                      </div>
                      <p className="mt-1.5 text-[11px] text-neutral-500">
                        Fills in the brief, rubric and entry rules for you to edit. Replace anything in {'{{double braces}}'} before publishing.
                      </p>
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div className="sm:col-span-3">
                      <label className={labelCls}>Title</label>
                      <input className={inputCls} value={draft.title} maxLength={120} onChange={(e) => update({ title: e.target.value })} />
                    </div>
                    <div>
                      <label className={labelCls}>Season</label>
                      <input
                        type="number"
                        min={1}
                        className={inputCls}
                        value={draft.season}
                        onChange={(e) => update({ season: Math.max(1, Math.floor(Number(e.target.value) || 1)) })}
                      />
                    </div>
                  </div>

                  <div>
                    <label className={labelCls}>Slug (the campaign's id, can't change after creating)</label>
                    <input
                      className={`${inputCls} font-mono`}
                      value={draft.slug}
                      disabled={!isNew}
                      onChange={(e) => {
                        setSlugTouched(true);
                        update({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '') });
                      }}
                    />
                  </div>

                  <div>
                    <label className={labelCls}>Tagline (shown on the home banner)</label>
                    <input className={inputCls} value={draft.tagline} maxLength={280} onChange={(e) => update({ tagline: e.target.value })} />
                  </div>

                  <div>
                    <label className={labelCls}>
                      Brief (Markdown: ## headings, - lists, **bold**, [links](https://...))
                    </label>
                    <textarea
                      rows={12}
                      className={`${inputCls} font-mono text-xs leading-relaxed`}
                      value={draft.briefMarkdown}
                      onChange={(e) => update({ briefMarkdown: e.target.value })}
                    />
                  </div>

                  <div className={`grid grid-cols-1 gap-3 ${draft.teamMode === 'team' ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
                    {draft.teamMode === 'team' && (
                      <div>
                        <label className={labelCls} htmlFor="campaign-teams-lock">Teams lock</label>
                        <input
                          id="campaign-teams-lock"
                          type="datetime-local"
                          className={inputCls}
                          value={isoToLocalInput(draft.teamsLockAt)}
                          onChange={(e) => update({ teamsLockAt: localInputToIso(e.target.value) })}
                        />
                      </div>
                    )}
                    <div>
                      <label className={labelCls}>Entries open</label>
                      <input
                        type="datetime-local"
                        className={inputCls}
                        value={isoToLocalInput(draft.opensAt)}
                        onChange={(e) => update({ opensAt: localInputToIso(e.target.value) })}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Entries close</label>
                      <input
                        type="datetime-local"
                        className={inputCls}
                        value={isoToLocalInput(draft.closesAt)}
                        onChange={(e) => update({ closesAt: localInputToIso(e.target.value) })}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Winners announced by</label>
                      <input
                        type="datetime-local"
                        className={inputCls}
                        value={isoToLocalInput(draft.judgingEndsAt)}
                        onChange={(e) => update({ judgingEndsAt: localInputToIso(e.target.value) })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div>
                      <label className={labelCls}>XP needed to enter</label>
                      <input
                        type="number"
                        min={0}
                        className={inputCls}
                        value={draft.minXp}
                        onChange={(e) => update({ minXp: Math.max(0, Math.floor(Number(e.target.value) || 0)) })}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Teams</label>
                      <select
                        className={inputCls}
                        value={draft.teamMode}
                        onChange={(e) => update({ teamMode: e.target.value as Campaign['teamMode'] })}
                      >
                        <option value="solo_or_duo">Solo or duo</option>
                        <option value="solo">Solo only</option>
                        <option value="team">Teams with roles</option>
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>README words (0 = off)</label>
                      <input
                        type="number"
                        min={0}
                        className={inputCls}
                        value={draft.minReadmeWords}
                        onChange={(e) => update({ minReadmeWords: Math.max(0, Math.floor(Number(e.target.value) || 0)) })}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Second link label</label>
                      <input
                        className={inputCls}
                        value={draft.linkLabel}
                        maxLength={80}
                        onChange={(e) => update({ linkLabel: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    {draft.teamMode === 'team' && (
                      <>
                        <div>
                          <label className={labelCls} htmlFor="campaign-min-team">Smallest team</label>
                          <input
                            id="campaign-min-team"
                            type="number"
                            min={TEAM_SIZE_MIN}
                            max={TEAM_SIZE_MAX}
                            className={inputCls}
                            value={draft.minTeamSize}
                            onChange={(e) => update({ minTeamSize: Math.floor(Number(e.target.value) || 0) })}
                          />
                        </div>
                        <div>
                          <label className={labelCls} htmlFor="campaign-max-team">Largest team</label>
                          <input
                            id="campaign-max-team"
                            type="number"
                            min={TEAM_SIZE_MIN}
                            max={TEAM_SIZE_MAX}
                            className={inputCls}
                            value={draft.maxTeamSize}
                            onChange={(e) => update({ maxTeamSize: Math.floor(Number(e.target.value) || 0) })}
                          />
                        </div>
                      </>
                    )}
                    <div>
                      <label className={labelCls} htmlFor="campaign-max-changes">Changes judged (0 = off)</label>
                      <input
                        id="campaign-max-changes"
                        type="number"
                        min={0}
                        max={MAX_CHANGES_LIMIT}
                        className={inputCls}
                        value={draft.maxChanges}
                        onChange={(e) => update({ maxChanges: Math.max(0, Math.floor(Number(e.target.value) || 0)) })}
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-neutral-700 dark:text-neutral-300">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={draft.needsAppUrl} onChange={(e) => update({ needsAppUrl: e.target.checked })} />
                      Ask for a link to the working app
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={draft.allowForks} onChange={(e) => update({ allowForks: e.target.checked })} />
                      Accept forks (for improving an existing app)
                    </label>
                  </div>
                  {draft.teamMode === 'team' && (
                    <p className="text-[11px] text-neutral-500">
                      Every team needs at least one designer and one front-end developer. Students invite each other and choose whether to accept until teams lock; then you pair up whoever is left, under this editor. A day or two before entries open works well.
                    </p>
                  )}

                  {draft.teamMode === 'team' && (
                    <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 space-y-3">
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-700 dark:text-neutral-300 cursor-pointer">
                        <input type="checkbox" checked={draft.hasQualifier} onChange={(e) => update({ hasQualifier: e.target.checked })} />
                        Students must pass a qualifier first
                      </label>
                      {draft.hasQualifier && (
                        <>
                          <p className="text-[11px] text-neutral-500">
                            Students send links to their work. You pass each one or say what to fix, under this editor, and everyone who passes can compete. Close it a few days before teams lock, so you have time to review and they have time to form teams.
                          </p>
                          <div className="sm:max-w-xs">
                            <label className={labelCls} htmlFor="campaign-qualifier-closes">Qualifier closes</label>
                            <input
                              id="campaign-qualifier-closes"
                              type="datetime-local"
                              className={inputCls}
                              value={isoToLocalInput(draft.qualifierClosesAt)}
                              onChange={(e) => update({ qualifierClosesAt: localInputToIso(e.target.value) })}
                            />
                          </div>
                          {QUALIFIER_TASKS.map(({ key, label }) => (
                            <div key={key}>
                              <label className={labelCls} htmlFor={`campaign-qualifier-${key}`}>Task: {label.toLowerCase()} (Markdown)</label>
                              <textarea
                                id={`campaign-qualifier-${key}`}
                                rows={5}
                                maxLength={QUALIFIER_TASK_MAX}
                                className={inputCls}
                                value={draft.qualifierTasks[key]}
                                onChange={(e) => update({ qualifierTasks: { ...draft.qualifierTasks, [key]: e.target.value } })}
                              />
                            </div>
                          ))}
                        </>
                      )}
                    </div>
                  )}

                  {/* Rubric */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className={labelCls}>Judging rubric ({rubricTotal(draft.rubric)} points)</label>
                      <button
                        type="button"
                        onClick={() => update({ rubric: [...draft.rubric, { label: '', points: 10 }] })}
                        className="text-xs font-semibold text-neutral-600 dark:text-neutral-300 inline-flex items-center gap-1 cursor-pointer"
                        disabled={draft.rubric.length >= 12}
                      >
                        <Plus className="w-3 h-3" /> Add line
                      </button>
                    </div>
                    {draft.rubric.map((r, i) => (
                      <div key={i} className="flex gap-2">
                        <input
                          className={inputCls}
                          placeholder="What is judged"
                          value={r.label}
                          onChange={(e) =>
                            update({ rubric: draft.rubric.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })
                          }
                        />
                        <input
                          type="number"
                          min={0}
                          className={inputCls}
                          style={{ width: '6rem', flexShrink: 0 }}
                          value={r.points}
                          onChange={(e) =>
                            update({
                              rubric: draft.rubric.map((x, j) => (j === i ? { ...x, points: Math.max(0, Number(e.target.value) || 0) } : x)),
                            })
                          }
                        />
                        <button
                          type="button"
                          aria-label="Remove rubric line"
                          onClick={() => update({ rubric: draft.rubric.filter((_, j) => j !== i) })}
                          className="p-2 text-neutral-400 hover:text-red-500 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Rewards */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className={labelCls}>Rewards</label>
                      <button
                        type="button"
                        onClick={() => update({ rewards: [...draft.rewards, ''] })}
                        className="text-xs font-semibold text-neutral-600 dark:text-neutral-300 inline-flex items-center gap-1 cursor-pointer"
                        disabled={draft.rewards.length >= 10}
                      >
                        <Plus className="w-3 h-3" /> Add reward
                      </button>
                    </div>
                    {draft.rewards.map((r, i) => (
                      <div key={i} className="flex gap-2">
                        <input
                          className={inputCls}
                          placeholder="e.g. 1st place: ₦20,000 and the Campaign Winner badge"
                          value={r}
                          onChange={(e) => update({ rewards: draft.rewards.map((x, j) => (j === i ? e.target.value : x)) })}
                        />
                        <button
                          type="button"
                          aria-label="Remove reward"
                          onClick={() => update({ rewards: draft.rewards.filter((_, j) => j !== i) })}
                          className="p-2 text-neutral-400 hover:text-red-500 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {errors.length > 0 && (
                <ul className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 text-xs text-amber-800 dark:text-amber-300 space-y-0.5">
                  {errors.map((e) => (
                    <li key={e}>• {e}</li>
                  ))}
                </ul>
              )}

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-neutral-100 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={save}
                  disabled={busy || !dirty || errors.length > 0}
                  className="px-4 py-2 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  {isNew ? 'Create draft' : 'Save changes'}
                </button>

                {!isNew && (
                  <>
                    {(draft.status === 'draft' || draft.status === 'archived') && (
                      <StatusButton
                        icon={Megaphone}
                        label="Publish"
                        disabled={busy}
                        onClick={() => changeStatus('open', 'Publish this campaign? Students will see it straight away, and entries open on the open date.')}
                      />
                    )}
                    {draft.status === 'open' && (
                      <StatusButton
                        icon={Gavel}
                        label="Start judging now"
                        disabled={busy}
                        onClick={() => changeStatus('judging', 'Close entries and voting now and start judging?')}
                      />
                    )}
                    {(draft.status === 'open' || draft.status === 'judging') && (
                      <StatusButton
                        icon={Lock}
                        label="End campaign"
                        disabled={busy}
                        onClick={() => changeStatus('closed', 'End the campaign? Students will see "Ended. See winners", and each team will see its own scores. Scores can\'t change after this. Crown winners below first.')}
                      />
                    )}
                    {draft.status !== 'draft' && draft.status !== 'archived' && (
                      <StatusButton
                        icon={Archive}
                        label="Archive"
                        disabled={busy}
                        onClick={() => changeStatus('archived', 'Archive this campaign? It will be hidden from students.')}
                      />
                    )}
                    {draft.status !== 'draft' && (
                      <StatusButton
                        icon={FileEdit}
                        label="Back to draft"
                        disabled={busy}
                        onClick={() => changeStatus('draft', 'Unpublish this campaign and hide it from students?')}
                      />
                    )}
                    {(draft.status === 'draft' || draft.status === 'archived') ? (
                      <button
                        type="button"
                        onClick={askDelete}
                        disabled={busy || !!deleting}
                        className="ml-auto px-3 py-2 rounded-xl border border-red-200 dark:border-red-900/60 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                    ) : (
                      <span className="ml-auto text-[11px] text-neutral-400">Archive a campaign to delete it.</span>
                    )}
                  </>
                )}
              </div>

              {deleting && (
                <div className="p-4 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 space-y-3">
                  <div className="flex items-start gap-2 text-sm text-red-800 dark:text-red-200">
                    <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                    <div>
                      <div className="font-semibold">Delete "{draft.title || draft.id}" permanently?</div>
                      <div className="text-xs mt-0.5">This can't be undone.</div>
                    </div>
                  </div>
                  {deleting.entries === null ? (
                    <div className="text-xs text-red-700 dark:text-red-300 inline-flex items-center gap-1.5">
                      <Loader2 className="w-3 h-3 animate-spin" /> Counting its entries...
                    </div>
                  ) : deleting.entries > 0 ? (
                    <label className="flex items-start gap-2 text-xs text-red-800 dark:text-red-200 cursor-pointer">
                      <input
                        type="checkbox"
                        className="mt-0.5"
                        checked={deleting.withEntries}
                        onChange={(e) => setDeleting({ ...deleting, withEntries: e.target.checked })}
                      />
                      <span>
                        Also delete its {deleting.entries} entr{deleting.entries === 1 ? 'y' : 'ies'}. Otherwise they stay in the
                        entry list below, no longer attached to a campaign. Badges and XP already earned are kept either way.
                      </span>
                    </label>
                  ) : deleting.entries === 0 ? (
                    <div className="text-xs text-red-700 dark:text-red-300">It has no entries.</div>
                  ) : (
                    <div className="text-xs text-red-700 dark:text-red-300">Couldn't count its entries; they will be kept.</div>
                  )}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={confirmDelete}
                      disabled={busy || deleting.entries === null}
                      className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                      Delete permanently
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleting(null)}
                      disabled={busy}
                      className="px-3 py-2 rounded-xl text-xs font-semibold text-neutral-600 dark:text-neutral-300 hover:bg-white/60 dark:hover:bg-neutral-800 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
              {draft.status === 'open' && (
                <p className="text-[11px] text-neutral-500">
                  Open campaigns move to judging by themselves when the close date passes; "End campaign" shows the winners.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
    {stored && needsQualifier(stored) && stored.status !== 'draft' && stored.status !== 'archived' && <CampaignQualifierBoard campaign={stored} />}
    {stored?.teamMode === 'team' && stored.status !== 'draft' && stored.status !== 'archived' && <CampaignTeamBoard campaign={stored} />}
    {stored && stored.status !== 'draft' && stored.status !== 'archived' && <CampaignJudgingBoard key={stored.id} campaign={stored} entries={entries} />}
    </>
  );
};

const StatusButton: React.FC<{ icon: React.ElementType; label: string; onClick: () => void; disabled?: boolean }> = ({
  icon: Icon,
  label,
  onClick,
  disabled,
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
  >
    <Icon className="w-3.5 h-3.5" /> {label}
  </button>
);
