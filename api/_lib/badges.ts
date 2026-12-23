import {
  BADGES,
  PIONEER_XP,
  levelKey,
  newlyEarned,
  qualifyingBadges,
  type AwardedBadge,
  type BadgeId,
} from '../../shared/badges.js';
import { ACTIVE_QUESTS } from '../../shared/questsConfig.js';
import { normalizeAcademicLevel } from '../../shared/profileOptions.js';
import { postToDiscord } from './discord.js';

/**
 * Works out which badges a user has earned and saves any new ones to
 * users/{uid}.badges. Returns the ids newly awarded (for a toast).
 *
 * Pioneer is a race: pioneers/{levelKey} is created once, in a transaction, by the
 * first student in that level to reach PIONEER_XP.
 */
export async function syncBadges(db: any, uid: string): Promise<BadgeId[]> {
  const userRef = db.collection('users').doc(uid);
  const userSnap = await userRef.get();
  if (!userSnap.exists) return [];
  const user = userSnap.data() || {};
  const existing: AwardedBadge[] = Array.isArray(user.badges) ? user.badges : [];
  const has = (id: BadgeId) => existing.some((b) => b.id === id);

  const [ownProjects, contributed, campaignAsAuthor, campaignAsPartner, campaignAsMember] = await Promise.all([
    db.collection('projects').where('authorUid', '==', uid).where('approvalStatus', '==', 'approved').select('status', 'isSuspended').get(),
    has('contributor')
      ? Promise.resolve(null)
      : db.collection('projects').where('contributorUids', 'array-contains', uid).select('authorUid', 'approvalStatus', 'isSuspended').get(),
    db.collection('campaignSubmissions').where('authorUid', '==', uid).select('status').get(),
    db.collection('campaignSubmissions').where('partnerUid', '==', uid).select('status').get(),
    db.collection('campaignSubmissions').where('memberUids', 'array-contains', uid).select('status').get(),
  ]);

  const approved = ownProjects.docs.map((d: any) => d.data()).filter((p: any) => p.isSuspended !== true);
  const contributedCount = contributed
    ? contributed.docs
        .map((d: any) => d.data())
        .filter((p: any) => p.authorUid !== uid && p.approvalStatus === 'approved' && p.isSuspended !== true).length
    : 1;

  let isLevelPioneer = has('pioneer');
  let pioneerNote: string | undefined;
  const level = normalizeAcademicLevel(user.academicLevel);
  if (!isLevelPioneer && level && (Number(user.xp) || 0) >= PIONEER_XP) {
    const pioneerRef = db.collection('pioneers').doc(levelKey(level));
    isLevelPioneer = await db.runTransaction(async (tx: any) => {
      const snap = await tx.get(pioneerRef);
      if (snap.exists) return snap.data()?.uid === uid;
      tx.create(pioneerRef, { uid, level, xp: Number(user.xp) || 0, awardedAt: new Date().toISOString() });
      return true;
    });
    if (isLevelPioneer) pioneerNote = level;
  }

  const fresh = newlyEarned(
    existing,
    qualifyingBadges({
      approvedProjects: approved.length,
      launchedProjects: approved.filter((p: any) => p.status === 'launched').length,
      contributedProjects: contributedCount,
      streakDays: Number(user.streakDays) || 0,
      completedQuests: Array.isArray(user.completedQuests) ? user.completedQuests : [],
      allQuestIds: ACTIVE_QUESTS.map((q) => q.id),
      campaignStatuses: [...campaignAsAuthor.docs, ...campaignAsPartner.docs, ...campaignAsMember.docs].map((d: any) => d.data()?.status),
      verificationStatus: user.verificationStatus,
      isLevelPioneer,
    })
  );
  if (fresh.length === 0) return [];

  const now = new Date().toISOString();
  const additions: AwardedBadge[] = fresh.map((id) => ({
    id,
    awardedAt: now,
    ...(id === 'pioneer' && pioneerNote ? { note: pioneerNote } : {}),
  }));

  // Re-read inside a transaction so two concurrent syncs can't double-add.
  return db.runTransaction(async (tx: any) => {
    const snap = await tx.get(userRef);
    const current: AwardedBadge[] = Array.isArray(snap.data()?.badges) ? snap.data().badges : [];
    const toAdd = additions.filter((a) => !current.some((b) => b.id === a.id));
    if (toAdd.length === 0) return [];
    tx.update(userRef, { badges: [...current, ...toAdd] });
    return toAdd.map((a) => a.id);
  });
}

/** Never lets a badge problem fail the XP event that triggered it. */
export async function syncBadgesSafe(db: any, uid: string): Promise<BadgeId[]> {
  try {
    const ids = await syncBadges(db, uid);
    if (ids.length) {
      const user = (await db.collection('users').doc(uid).get()).data() || {};
      await postToDiscord({
        kind: 'badges_earned',
        badges: ids.map((id) => BADGES[id].name),
        student: String(user.displayName || 'A student'),
        handle: user.handle || null,
      });
    }
    return ids;
  } catch (err: any) {
    console.warn('[badges] sync failed for', uid, err?.message || err);
    return [];
  }
}

export { BADGES };
