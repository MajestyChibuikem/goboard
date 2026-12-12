// The activity events of /api/xp-event (moved out of api/xp-event.ts unchanged).
import { syncBadgesSafe } from '../badges.js';
import type { XpEventContext } from './context.js';

/** DAILY_LOGIN */
export async function handleDailyLogin(ctx: XpEventContext) {
  const { res, db, today, callerUid, XP_VALUES, readXpGrantState, XpTransactionAccumulator } = ctx;
    const userRef = db.collection('users').doc(callerUid);
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];

    let awarded = 0;
    let finalStreak = 1;

    await db.runTransaction(async (tx) => {
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists) return;

      const data = userSnap.data() || {};
      if (data.lastLoginDate === today) {
        finalStreak = data.streakDays || 1;
        return; // Already logged in today
      }

      let newStreak = 1;
      if (data.lastLoginDate === yesterday) {
        newStreak = (data.streakDays || 1) + 1;
      }
      finalStreak = newStreak;

      const streakLedgerId = `streak_${callerUid}_${today}`;
      let streakRead: any = null;
      if (newStreak % 3 === 0) {
        streakRead = await readXpGrantState(
          tx,
          db,
          streakLedgerId,
          callerUid,
          XP_VALUES.LOGIN_STREAK,
          today
        );
      }

      // Writes
      const acc = new XpTransactionAccumulator();
      if (streakRead) {
        awarded = acc.addGrant(
          db,
          streakLedgerId,
          callerUid,
          streakRead,
          'LOGIN_STREAK',
          today,
          { streakDays: newStreak }
        );
      }

      acc.setUserExtraFields(callerUid, {
        lastLoginDate: today,
        streakDays: newStreak,
      });

      acc.apply(tx, db);
    });

    const newBadges = await syncBadgesSafe(db, callerUid);
    return res.status(200).json({ success: true, awarded, streakDays: finalStreak, newBadges });
}

/** GITHUB_SYNC */
export async function handleGithubSync(ctx: XpEventContext) {
  const { req, res, db, FieldValue, today, callerUid, authResult, getVerifiedGitHubId, XP_VALUES, readXpGrantState, XpTransactionAccumulator, fetchServerGitHubBundle } = ctx;
    const userRef = db.collection('users').doc(callerUid);
    const userSnap = await userRef.get();
    if (!userSnap.exists) {
      return res.status(404).json({ error: 'User profile not found.' });
    }

    const userData = userSnap.data() || {};
    const { githubUsername: bodyUsername, accessToken: userAccessToken } = req.body || {};

    // Only a GitHub account linked through Firebase Auth (OAuth) is "verified".
    // A typed-in username is still saved for display, but never earns XP.
    const verifiedGitHubId = getVerifiedGitHubId(authResult);
    const knownUsername =
      (typeof bodyUsername === 'string' && bodyUsername.trim()) ||
      userData.githubProfile?.displayUsername ||
      userData.githubProfile?.username ||
      undefined;

    if (!verifiedGitHubId && !knownUsername) {
      return res.status(400).json({
        error: 'No GitHub account linked to your profile. Please connect GitHub first.',
      });
    }

    let freshProfile: any = null;
    try {
      freshProfile = await fetchServerGitHubBundle({
        githubNumericId: verifiedGitHubId || undefined,
        knownUsername: verifiedGitHubId ? undefined : knownUsername,
        userAccessToken:
          verifiedGitHubId && typeof userAccessToken === 'string' ? userAccessToken : undefined,
        previousRewardedDate: userData.lastRewardedCodingDate,
      });
    } catch (fetchErr: any) {
      console.warn('[xp-event] GitHub fetch failed during GITHUB_SYNC:', fetchErr?.message);
      return res.status(502).json({ error: 'Could not reach GitHub. Please retry shortly.' });
    }

    if (!freshProfile?.username) {
      return res.status(502).json({ error: 'Unable to retrieve GitHub profile.' });
    }

    const isVerified = Boolean(
      verifiedGitHubId && String(freshProfile.githubId || '') === verifiedGitHubId
    );
    freshProfile.isVerifiedOAuth = isVerified;

    // Coding-activity XP: only for verified accounts, once per new active day within 7 days
    const activeDate = freshProfile.lastActiveDate;
    const lastRewarded = userData.lastRewardedCodingDate;
    let eligibleForActiveXp = false;
    if (isVerified && activeDate) {
      const activeMs = new Date(activeDate).getTime();
      const sevenDaysAgo = Date.now() - 7 * 86400000;
      if (activeMs >= sevenDaysAgo && (!lastRewarded || activeDate > lastRewarded)) {
        eligibleForActiveXp = true;
      }
    }

    const connectLedgerId = `github_connect_${callerUid}`;
    const activeLedgerId = activeDate ? `github_${callerUid}_${activeDate}` : null;
    let awarded = 0;

    await db.runTransaction(async (tx) => {
      let connectRead: any = null;
      if (isVerified) {
        connectRead = await readXpGrantState(
          tx,
          db,
          connectLedgerId,
          callerUid,
          XP_VALUES.GITHUB_CONNECT,
          today,
          true // First-time GitHub connection milestone bypasses daily cap
        );
      }

      let activeRead: any = null;
      if (eligibleForActiveXp && activeLedgerId) {
        activeRead = await readXpGrantState(
          tx,
          db,
          activeLedgerId,
          callerUid,
          XP_VALUES.GITHUB_ACTIVE_DAY,
          today
        );
      }

      const acc = new XpTransactionAccumulator();
      let awardedConnect = 0;
      if (connectRead) {
        awardedConnect = acc.addGrant(
          db,
          connectLedgerId,
          callerUid,
          connectRead,
          'GITHUB_CONNECT',
          today,
          { username: freshProfile.username, githubId: verifiedGitHubId }
        );
      }

      let awardedActive = 0;
      if (activeRead && activeLedgerId) {
        awardedActive = acc.addGrant(
          db,
          activeLedgerId,
          callerUid,
          activeRead,
          'GITHUB_ACTIVE_DAY',
          today,
          { activeDate }
        );
      }
      awarded = awardedConnect + awardedActive;

      const updatePayload: Record<string, any> = {
        githubProfile: freshProfile,
        githubUsernameLower: freshProfile.username.toLowerCase(),
        githubSyncedAt: FieldValue.serverTimestamp(),
        githubVerifiedId: isVerified ? verifiedGitHubId : null,
      };

      if (awardedActive > 0 && activeDate) {
        updatePayload.lastRewardedCodingDate = activeDate;
        freshProfile.lastRewardedCodingDate = activeDate;
        updatePayload.githubProfile = freshProfile;
      }

      acc.setUserExtraFields(callerUid, updatePayload);
      acc.apply(tx, db);
    });

    const updatedUserSnap = await userRef.get();
    const updatedUserData = updatedUserSnap.data() || {};

    return res.status(200).json({
      success: true,
      awarded,
      verified: isVerified,
      profile: freshProfile,
      newTotalXp: Number(updatedUserData.xp) || 0,
      newTotalSeasonXp: Number(updatedUserData.seasonXp) || 0,
    });
}
