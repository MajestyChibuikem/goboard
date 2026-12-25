import { campaignFromData, type Campaign } from '../../shared/campaigns.js';
import {
  averageScores,
  checkPoints,
  entryPeople,
  judgingStage,
  sameRubric,
  scoreFromData,
  SCORE_COMMENT_MAX,
  type MyEntryResult,
} from '../../shared/campaignScores.js';

// Judging campaign entries (POST /api/quest-check with one of these actions):
//  - score_entry: an admin saves their points for one entry while the campaign is judged.
//  - my_entry_result: a student gets their own entry's result once the campaign has ended.
// Browsers can't write scores, and only admins can read them, so nothing leaks early.

type Db = any;
interface Caller {
  uid: string;
  data: Record<string, any>;
  isAdmin: () => Promise<boolean>;
}

class ScoreError extends Error {
  constructor(message: string, public status = 409) {
    super(message);
  }
}

/** Entries that were let into the competition. */
const JUDGED = ['approved', 'winner'];

async function loadCampaign(db: Db, id: unknown): Promise<Campaign> {
  const campaignId = String(id || '').trim();
  const snap = campaignId ? await db.collection('campaigns').doc(campaignId).get() : null;
  if (!snap?.exists) throw new ScoreError('That campaign no longer exists.', 404);
  return campaignFromData(snap.id, snap.data() || {});
}

async function scoreEntry(db: Db, body: any, me: Caller, now: number) {
  if (!(await me.isAdmin())) throw new ScoreError('Only administrators can score entries.', 403);
  const submissionId = String(body.submissionId || '').trim();
  const snap = submissionId ? await db.collection('campaignSubmissions').doc(submissionId).get() : null;
  if (!snap?.exists) throw new ScoreError('That entry no longer exists.', 404);
  const entry = snap.data();
  if (!JUDGED.includes(entry.status)) throw new ScoreError('Approve this entry before scoring it.');
  if (entryPeople(entry).includes(me.uid)) throw new ScoreError("You're on this entry, so another admin has to score it.", 403);

  const campaign = await loadCampaign(db, entry.campaignId);
  const stage = judgingStage(campaign, now);
  if (stage === 'early') throw new ScoreError('Scoring starts when entries close.');
  if (stage !== 'open') throw new ScoreError(`${campaign.title} has ended, so its scores can't change.`);
  // Otherwise points could land on a line the judge never saw.
  if (!sameRubric(campaign.rubric, body.rubric)) throw new ScoreError('The rubric just changed. Check it, then score this entry again.');
  const { points, error } = checkPoints(campaign.rubric, body.points);
  if (error) throw new ScoreError(error, 400);

  // One score per judge: saving again replaces it.
  await db.collection('campaignScores').doc(`${submissionId}__${me.uid}`).set({
    campaignId: campaign.id,
    submissionId,
    judgeUid: me.uid,
    judgeName: me.data.handle ? `@${me.data.handle}` : String(me.data.displayName || 'Judge'),
    rubric: campaign.rubric,
    points,
    comment: String(body.comment || '').trim().slice(0, SCORE_COMMENT_MAX),
    updatedAt: new Date(now).toISOString(),
  });
  return {};
}

async function myEntryResult(db: Db, body: any, me: Caller, now: number): Promise<{ result: MyEntryResult | null }> {
  const campaign = await loadCampaign(db, body.campaignId);
  if (judgingStage(campaign, now) !== 'final') throw new ScoreError('Scores are shown when the campaign ends.', 403);
  const entries = db.collection('campaignSubmissions');
  const found = await Promise.all([
    entries.where('authorUid', '==', me.uid).get(),
    entries.where('partnerUid', '==', me.uid).get(),
    entries.where('memberUids', 'array-contains', me.uid).get(),
  ]);
  const mine = found
    .flatMap((s: any) => s.docs)
    .find((d: any) => d.data().campaignId === campaign.id && JUDGED.includes(d.data().status));
  if (!mine) return { result: null };
  const snap = await db.collection('campaignScores').where('submissionId', '==', mine.id).get();
  const scores = snap.docs.map((d: any) => scoreFromData(d.data())).filter((s: any) => sameRubric(campaign.rubric, s.rubric));
  const average = averageScores(campaign.rubric, scores);
  return { result: average && { ...average, comments: scores.map((s: any) => s.comment).filter(Boolean) } };
}

const ACTIONS: Record<string, (db: Db, body: any, me: Caller, now: number) => Promise<Record<string, unknown>>> = {
  score_entry: scoreEntry,
  my_entry_result: myEntryResult,
};

export const isScoreAction = (action: unknown): action is string => typeof action === 'string' && Object.hasOwn(ACTIONS, action);

export async function handleScoreAction(db: Db, action: string, body: any, me: Caller, res: any, now = Date.now()) {
  try {
    return res.status(200).json({ success: true, ...(await ACTIONS[action](db, body, me, now)) });
  } catch (err) {
    if (err instanceof ScoreError) return res.status(err.status).json({ success: false, error: err.message });
    throw err;
  }
}
