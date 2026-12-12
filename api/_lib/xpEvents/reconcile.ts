// The reconcile events of /api/xp-event (moved out of api/xp-event.ts unchanged).
import { syncBadgesSafe } from '../badges.js';
import type { XpEventContext } from './context.js';

/** RECONCILE_XP */
export async function handleReconcileXp(ctx: XpEventContext) {
  const { res, db, FieldValue, callerUid, authResult, projectId, writingId, getVerifiedGitHubId, XP_VALUES, hasRewardableOnboarding } = ctx;
    const userRef = db.collection('users').doc(callerUid);
    const userSnap = await userRef.get();
    if (!userSnap.exists) {
      return res.status(404).json({ error: 'User profile not found.' });
    }

    const userData = userSnap.data() || {};
    const existingIds = new Set<string>(
      Array.isArray(userData.xpLedgerIds) ? userData.xpLedgerIds : []
    );
    const newLedgerIds: string[] = [];
    let totalAwarded = 0;

    // 1. Check Onboarding XP (+25 XP): only once the profile is actually filled in.
    // Skipping onboarding sets onboardingCompletedAt too, so that alone doesn't count.
    const hasCompletedOnboarding = hasRewardableOnboarding(userData);
    const onboardingLedgerRef = db.collection('xpLedger').doc(`onboarding_${callerUid}`);
    const onboardingSnap = await onboardingLedgerRef.get();
    const needsOnboardingXp =
      hasCompletedOnboarding &&
      !onboardingSnap.exists &&
      !existingIds.has(`onboarding_${callerUid}`);

    // 2. Check GitHub Connection XP (+15 XP)
    // Only a verified (OAuth-linked) GitHub account earns the connection bonus
    const hasGitHub = Boolean(getVerifiedGitHubId(authResult) && userData.githubVerifiedId);
    const ghLedgerRef = db.collection('xpLedger').doc(`github_connect_${callerUid}`);
    const ghSnap = await ghLedgerRef.get();
    const needsGitHubXp =
      hasGitHub && !ghSnap.exists && !existingIds.has(`github_connect_${callerUid}`);

    // 3. Check Submitted & Approved Projects XP
    const userProjectsSnap = await db
      .collection('projects')
      .where('authorUid', '==', callerUid)
      .get();

    const pendingProjectSubmits: string[] = [];
    const pendingProjectApprovals: string[] = [];
    let needsFirstProjectXp = false;

    // Submission XP and the first-project bonus are only for approved projects.
    const approvedProjectDocs = userProjectsSnap.docs.filter((d) => {
      const data = d.data() || {};
      return data.approvalStatus === 'approved' && data.isSuspended !== true;
    });
    if (approvedProjectDocs.length > 0) {
      const firstLedgerRef = db.collection('xpLedger').doc(`first_${callerUid}`);
      const firstSnap = await firstLedgerRef.get();
      if (!firstSnap.exists && !existingIds.has(`first_${callerUid}`)) {
        needsFirstProjectXp = true;
      }

      for (const projDoc of approvedProjectDocs) {
        const projId = projDoc.id;
        const projData = projDoc.data() || {};

        const submitLedgerRef = db.collection('xpLedger').doc(`submit_${projId}`);
        const submitSnap = await submitLedgerRef.get();
        if (!submitSnap.exists && !existingIds.has(`submit_${projId}`)) {
          pendingProjectSubmits.push(projId);
        }

        if (projData.approvalStatus === 'approved') {
          const approveLedgerRef = db.collection('xpLedger').doc(`approve_${projId}`);
          const approveSnap = await approveLedgerRef.get();
          if (!approveSnap.exists && !existingIds.has(`approve_${projId}`)) {
            pendingProjectApprovals.push(projId);
          }
        }
      }
    }

    // 4. Check Lit Club Writings
    const userWritingsSnap = await db
      .collection('writings')
      .where('authorUid', '==', callerUid)
      .get();

    const pendingWritingSubmits: string[] = [];
    const pendingWritingApprovals: string[] = [];

    for (const writingDoc of userWritingsSnap.docs) {
      const writingId = writingDoc.id;
      const writingData = writingDoc.data() || {};
      // Submission XP is only for approved, non-suspended writings.
      if (writingData.approvalStatus !== 'approved' || writingData.isSuspended === true) continue;

      const [submitSnap, wsubmitSnap] = await Promise.all([
        db.collection('xpLedger').doc(`submit_writing_${writingId}`).get(),
        db.collection('xpLedger').doc(`wsubmit_${writingId}`).get(),
      ]);
      if (
        !submitSnap.exists &&
        !wsubmitSnap.exists &&
        !existingIds.has(`submit_writing_${writingId}`) &&
        !existingIds.has(`wsubmit_${writingId}`)
      ) {
        pendingWritingSubmits.push(writingId);
      }

      if (writingData.approvalStatus === 'approved') {
        const [approveSnap, wapproveSnap] = await Promise.all([
          db.collection('xpLedger').doc(`approve_writing_${writingId}`).get(),
          db.collection('xpLedger').doc(`wapprove_${writingId}`).get(),
        ]);
        if (
          !approveSnap.exists &&
          !wapproveSnap.exists &&
          !existingIds.has(`approve_writing_${writingId}`) &&
          !existingIds.has(`wapprove_${writingId}`)
        ) {
          pendingWritingApprovals.push(writingId);
        }
      }
    }

    // Quests are NOT reconciled here: quest XP is only granted by /api/quest-check
    // after the grader passes. Lost XP is never "healed" from derived totals either,
    // because that would silently undo admin deductions.
    const currentXp = Number(userData.xp) || 0;
    const currentSeasonXp = Number(userData.seasonXp) || 0;

    // If nothing needs reconciling, return immediately
    if (
      !needsOnboardingXp &&
      !needsGitHubXp &&
      !needsFirstProjectXp &&
      pendingProjectSubmits.length === 0 &&
      pendingProjectApprovals.length === 0 &&
      pendingWritingSubmits.length === 0 &&
      pendingWritingApprovals.length === 0
    ) {
      // Reconcile runs on sign-in: a good moment to catch up on badges too.
      const newBadges = await syncBadgesSafe(db, callerUid);
      return res.status(200).json({
        success: true,
        awarded: 0,
        reconciled: false,
        newTotalXp: currentXp,
        newTotalSeasonXp: currentSeasonXp,
        newBadges,
      });
    }

    // Grant all missing XP in one atomic batch. Ledger entries are *created*, not
    // set: if another request (e.g. a second tab signing in at the same moment)
    // already recorded one, the whole batch fails instead of paying twice.
    const writes = db.batch();
    const batch = {
      set: (ref: FirebaseFirestore.DocumentReference, data: FirebaseFirestore.DocumentData) => writes.create(ref, data),
      update: (ref: FirebaseFirestore.DocumentReference, data: Record<string, any>) => writes.update(ref, data),
    };
    const userUpdates: Record<string, any> = {};

    if (needsOnboardingXp) {
      const amount = XP_VALUES.ONBOARDING_COMPLETE;
      totalAwarded += amount;
      newLedgerIds.push(`onboarding_${callerUid}`);
      batch.set(onboardingLedgerRef, {
        userId: callerUid,
        amount,
        reason: 'ONBOARDING_COMPLETE',
        meta: { reconciled: true },
        createdAt: FieldValue.serverTimestamp(),
      });
      if (!userData.onboardingCompletedAt) {
        userUpdates.onboardingCompletedAt = FieldValue.serverTimestamp();
      }
    }

    if (needsGitHubXp) {
      const amount = XP_VALUES.GITHUB_CONNECT;
      totalAwarded += amount;
      newLedgerIds.push(`github_connect_${callerUid}`);
      batch.set(ghLedgerRef, {
        userId: callerUid,
        amount,
        reason: 'GITHUB_CONNECT',
        meta: {
          username: userData.githubProfile?.username || userData.githubUsernameLower || '',
          reconciled: true,
        },
        createdAt: FieldValue.serverTimestamp(),
      });
    }

    if (needsFirstProjectXp) {
      const amount = XP_VALUES.FIRST_PROJECT;
      totalAwarded += amount;
      newLedgerIds.push(`first_${callerUid}`);
      const firstLedgerRef = db.collection('xpLedger').doc(`first_${callerUid}`);
      batch.set(firstLedgerRef, {
        userId: callerUid,
        amount,
        reason: 'FIRST_PROJECT',
        meta: { reconciled: true },
        createdAt: FieldValue.serverTimestamp(),
      });
    }

    for (const projId of pendingProjectSubmits) {
      const amount = XP_VALUES.SUBMIT_PROJECT;
      totalAwarded += amount;
      newLedgerIds.push(`submit_${projId}`);
      const ledgerRef = db.collection('xpLedger').doc(`submit_${projId}`);
      batch.set(ledgerRef, {
        userId: callerUid,
        amount,
        reason: 'SUBMIT_PROJECT',
        meta: { projectId: projId, reconciled: true },
        createdAt: FieldValue.serverTimestamp(),
      });
    }

    for (const projId of pendingProjectApprovals) {
      const amount = XP_VALUES.PROJECT_APPROVED;
      totalAwarded += amount;
      newLedgerIds.push(`approve_${projId}`);
      const ledgerRef = db.collection('xpLedger').doc(`approve_${projId}`);
      batch.set(ledgerRef, {
        userId: callerUid,
        amount,
        reason: 'PROJECT_APPROVED',
        meta: { projectId: projId, reconciled: true },
        createdAt: FieldValue.serverTimestamp(),
      });
    }

    for (const writingId of pendingWritingSubmits) {
      const amount = XP_VALUES.SUBMIT_PROJECT;
      totalAwarded += amount;
      newLedgerIds.push(`wsubmit_${writingId}`);
      const ledgerRef = db.collection('xpLedger').doc(`wsubmit_${writingId}`);
      batch.set(ledgerRef, {
        userId: callerUid,
        amount,
        reason: 'SUBMIT_WRITING',
        meta: { writingId, reconciled: true },
        createdAt: FieldValue.serverTimestamp(),
      });
    }

    for (const writingId of pendingWritingApprovals) {
      const amount = XP_VALUES.PROJECT_APPROVED;
      totalAwarded += amount;
      newLedgerIds.push(`wapprove_${writingId}`);
      const ledgerRef = db.collection('xpLedger').doc(`wapprove_${writingId}`);
      batch.set(ledgerRef, {
        userId: callerUid,
        amount,
        reason: 'WRITING_APPROVED',
        meta: { writingId, reconciled: true },
        createdAt: FieldValue.serverTimestamp(),
      });
    }

    if (totalAwarded > 0) {
      userUpdates.xp = FieldValue.increment(totalAwarded);
      userUpdates.seasonXp = FieldValue.increment(totalAwarded);
    }
    if (newLedgerIds.length > 0) {
      userUpdates.xpLedgerIds = FieldValue.arrayUnion(...newLedgerIds);
    }

    if (Object.keys(userUpdates).length > 0) {
      batch.update(userRef, userUpdates);
    }

    try {
      await writes.commit();
    } catch (err: any) {
      // gRPC 6 = ALREADY_EXISTS: a concurrent reconcile got there first and paid it.
      if (err?.code === 6 || /already exists/i.test(String(err?.message))) {
        const fresh = (await userRef.get()).data() || {};
        return res.status(200).json({
          success: true,
          awarded: 0,
          reconciled: false,
          reason: 'ALREADY_RECONCILED',
          newTotalXp: Number(fresh.xp) || 0,
          newTotalSeasonXp: Number(fresh.seasonXp) || 0,
        });
      }
      throw err;
    }

    const finalXp = currentXp + totalAwarded;
    const finalSeasonXp = currentSeasonXp + totalAwarded;

    const newBadges = await syncBadgesSafe(db, callerUid);
    return res.status(200).json({
      success: true,
      awarded: totalAwarded,
      reconciled: true,
      newTotalXp: finalXp,
      newTotalSeasonXp: finalSeasonXp,
      newBadges,
    });
}
