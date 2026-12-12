// The onboarding events of /api/xp-event (moved out of api/xp-event.ts unchanged).
import { normalizeAcademicLevel } from '../../../shared/profileOptions.js';
import { syncBadgesSafe } from '../badges.js';
import type { XpEventContext } from './context.js';

/** ONBOARDING_COMPLETED */
export async function handleOnboardingCompleted(ctx: XpEventContext) {
  const { req, res, db, FieldValue, today, callerUid, XP_VALUES, readXpGrantState, XpTransactionAccumulator } = ctx;
    const { displayName, department, academicLevel, interests } = req.body || {};

    if (!displayName || typeof displayName !== 'string' || displayName.trim().length < 2 || displayName.trim().length > 40) {
      return res.status(400).json({ error: 'Display name must be between 2 and 40 characters.' });
    }

    if (!department || typeof department !== 'string' || department.trim().length < 2 || department.trim().length > 60) {
      return res.status(400).json({ error: 'Department must be between 2 and 60 characters.' });
    }

    // Leaderboards group students by level, so only the canonical values are stored.
    const normalizedLevel = normalizeAcademicLevel(academicLevel);
    if (!normalizedLevel) {
      return res.status(400).json({ error: 'Valid Academic Level is required.' });
    }

    const userRef = db.collection('users').doc(callerUid);
    const userSnap = await userRef.get();
    if (!userSnap.exists) {
      return res.status(404).json({ error: 'User profile not found.' });
    }

    const ledgerId = `onboarding_${callerUid}`;
    let awarded = 0;

    await db.runTransaction(async (tx) => {
      const readState = await readXpGrantState(
        tx,
        db,
        ledgerId,
        callerUid,
        XP_VALUES.ONBOARDING_COMPLETE,
        today,
        true // Official onboarding setup bonus bypasses daily cap
      );

      const acc = new XpTransactionAccumulator();
      awarded = acc.addGrant(
        db,
        ledgerId,
        callerUid,
        readState,
        'ONBOARDING_COMPLETE',
        today
      );

      const sanitizedInterests = Array.isArray(interests)
        ? interests.filter((i) => typeof i === 'string').slice(0, 5)
        : [];

      acc.setUserExtraFields(callerUid, {
        displayName: displayName.trim(),
        department: department.trim(),
        academicLevel: normalizedLevel,
        interests: sanitizedInterests,
        onboardingCompletedAt: FieldValue.serverTimestamp(),
      });

      acc.apply(tx, db);
    });

    const updatedUserSnap = await userRef.get();
    const updatedUserData = updatedUserSnap.data() || {};
    const newTotalXp = Number(updatedUserData.xp) || 0;
    const newTotalSeasonXp = Number(updatedUserData.seasonXp) || 0;

    const newBadges = await syncBadgesSafe(db, callerUid);
    return res.status(200).json({
      success: true,
      awarded,
      onboardingCompletedAt: new Date().toISOString(),
      newTotalXp,
      newTotalSeasonXp,
      newBadges,
    });
}

/** ONBOARDING_SKIPPED */
export async function handleOnboardingSkipped(ctx: XpEventContext) {
  const { req, res, db, FieldValue, callerUid } = ctx;
    const userRef = db.collection('users').doc(callerUid);
    const userSnap = await userRef.get();
    if (!userSnap.exists) {
      return res.status(404).json({ error: 'User profile not found.' });
    }

    const updates: Record<string, any> = {
      onboardingCompletedAt: FieldValue.serverTimestamp(),
    };
    const { displayName, department, academicLevel, interests } = req.body || {};
    if (typeof displayName === 'string' && displayName.trim().length >= 2) {
      updates.displayName = displayName.trim();
    }
    if (typeof department === 'string' && department.trim().length >= 2) {
      updates.department = department.trim();
    }
    // Same rule as completing onboarding: only canonical levels ("400 Level") are
    // stored, so the student shows up on their level's leaderboard and feed.
    const skippedLevel = normalizeAcademicLevel(academicLevel);
    if (skippedLevel) {
      updates.academicLevel = skippedLevel;
    }
    if (Array.isArray(interests)) {
      updates.interests = interests.filter((i: any) => typeof i === 'string').slice(0, 5);
    }

    await userRef.update(updates);
    return res.status(200).json({
      success: true,
      awarded: 0,
      onboardingCompletedAt: new Date().toISOString(),
    });
}
