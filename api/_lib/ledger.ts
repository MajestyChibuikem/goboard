import { FieldValue } from 'firebase-admin/firestore';
import { XP_LIMITS } from './xpRules.js';

export interface GrantXpReadState {
  alreadyGranted: boolean;
  userExists: boolean;
  dailyTotal: number;
  grantAmount: number;
  /**
   * False for rewards exempt from the daily cap (admin approvals, quests, onboarding,
   * first GitHub connection). They neither use up nor count towards the cap.
   */
  countsTowardDailyCap?: boolean;
  currentXp?: number;
  currentSeasonXp?: number;
}

export function getTodayString(): string {
  return new Date().toISOString().split('T')[0];
}

export async function readXpGrantState(
  tx: FirebaseFirestore.Transaction,
  db: FirebaseFirestore.Firestore,
  ledgerId: string,
  userId: string,
  amount: number,
  today: string,
  bypassDailyCap = false
): Promise<GrantXpReadState> {
  const ledgerRef = db.collection('xpLedger').doc(ledgerId);
  const userRef = db.collection('users').doc(userId);
  const dailyRef = db.collection('xpDaily').doc(`${userId}_${today}`);

  const [ledgerSnap, userSnap, dailySnap] = await Promise.all([
    tx.get(ledgerRef),
    tx.get(userRef),
    tx.get(dailyRef),
  ]);

  const userData = userSnap.exists ? userSnap.data() || {} : {};
  const existingLedgerIds: string[] = Array.isArray(userData.xpLedgerIds) ? userData.xpLedgerIds : [];
  const currentXp = Number(userData.xp) || 0;
  const currentSeasonXp = Number(userData.seasonXp) || 0;

  if (ledgerSnap.exists || existingLedgerIds.includes(ledgerId)) {
    return {
      alreadyGranted: true,
      userExists: userSnap.exists,
      dailyTotal: dailySnap.exists ? (dailySnap.data()?.total || 0) : 0,
      grantAmount: 0,
      currentXp,
      currentSeasonXp,
    };
  }

  if (!userSnap.exists) {
    return { alreadyGranted: false, userExists: false, dailyTotal: 0, grantAmount: 0, currentXp: 0, currentSeasonXp: 0 };
  }

  const dailyTotal = dailySnap.exists ? (dailySnap.data()?.total || 0) : 0;

  let grantAmount = amount;
  if (!bypassDailyCap) {
    const remaining = Math.max(0, XP_LIMITS.DAILY_XP_CAP - dailyTotal);
    grantAmount = Math.min(amount, remaining);
  }

  return {
    alreadyGranted: false,
    userExists: true,
    dailyTotal,
    grantAmount,
    countsTowardDailyCap: !bypassDailyCap,
    currentXp,
    currentSeasonXp,
  };
}

/**
 * Accumulator for XP ledger entries and user document updates within a single Firestore transaction.
 * Guarantees that each ledger, user, and daily record is written AT MOST ONCE per transaction,
 * preventing "Cannot modify a document more than once in a transaction" errors.
 */
export class XpTransactionAccumulator {
  private userDeltas = new Map<
    string,
    {
      xp: number;
      dailyTotal: number;
      /** XP in this transaction that counts towards the daily cap. */
      cappedXp: number;
      today: string;
      initialXp: number;
      initialSeasonXp: number;
      ledgerIds?: string[];
      extraUpdates?: Record<string, any>;
    }
  >();
  private ledgers: Array<{ ref: FirebaseFirestore.DocumentReference; data: any }> = [];

  /**
   * Adds an XP grant to the accumulator.
   * Creates the ledger entry and records the user/daily deltas without writing to user or daily documents yet.
   * Returns the amount awarded.
   */
  addGrant(
    db: FirebaseFirestore.Firestore,
    ledgerId: string,
    userId: string,
    readState: GrantXpReadState,
    reason: string,
    today: string,
    meta?: Record<string, any>
  ): number {
    if (readState.alreadyGranted || !readState.userExists || readState.grantAmount <= 0) {
      return 0;
    }

    const ledgerRef = db.collection('xpLedger').doc(ledgerId);
    this.ledgers.push({
      ref: ledgerRef,
      data: {
        userId,
        amount: readState.grantAmount,
        reason,
        meta: meta || {},
        createdAt: FieldValue.serverTimestamp(),
      },
    });

    const userEntry = this.userDeltas.get(userId) || {
      xp: 0,
      dailyTotal: readState.dailyTotal,
      cappedXp: 0,
      today,
      initialXp: readState.currentXp ?? 0,
      initialSeasonXp: readState.currentSeasonXp ?? 0,
      ledgerIds: [],
    };
    userEntry.xp += readState.grantAmount;
    // Cap-exempt rewards don't eat into the daily cap for everyday XP.
    if (readState.countsTowardDailyCap !== false) {
      userEntry.dailyTotal += readState.grantAmount;
      userEntry.cappedXp += readState.grantAmount;
    }
    userEntry.today = today;
    userEntry.ledgerIds = [...(userEntry.ledgerIds || []), ledgerId];
    this.userDeltas.set(userId, userEntry);

    return readState.grantAmount;
  }

  getUserTotalXp(userId: string): { newTotalXp: number; newTotalSeasonXp: number; awarded: number } {
    const userEntry = this.userDeltas.get(userId);
    if (!userEntry) {
      return { newTotalXp: 0, newTotalSeasonXp: 0, awarded: 0 };
    }
    return {
      awarded: userEntry.xp,
      newTotalXp: userEntry.initialXp + userEntry.xp,
      newTotalSeasonXp: userEntry.initialSeasonXp + userEntry.xp,
    };
  }

  /**
   * Sets additional fields to update on the user document in the same single update.
   */
  setUserExtraFields(userId: string, fields: Record<string, any>) {
    const userEntry = this.userDeltas.get(userId) || {
      xp: 0,
      dailyTotal: 0,
      cappedXp: 0,
      today: '',
      initialXp: 0,
      initialSeasonXp: 0,
      ledgerIds: [],
    };
    userEntry.extraUpdates = {
      ...(userEntry.extraUpdates || {}),
      ...fields,
    };
    this.userDeltas.set(userId, userEntry);
  }

  /**
   * Commits all ledger, daily, and user operations to the transaction.
   * Guarantees that each ledger, daily, and user document is written EXACTLY ONCE.
   */
  apply(tx: FirebaseFirestore.Transaction, db: FirebaseFirestore.Firestore) {
    // 1. Create each ledger entry
    for (const item of this.ledgers) {
      tx.set(item.ref, item.data);
    }

    // 2. Set each user's daily record at most once
    for (const [userId, entry] of this.userDeltas.entries()) {
      if (entry.cappedXp > 0 && entry.today) {
        const dailyRef = db.collection('xpDaily').doc(`${userId}_${entry.today}`);
        tx.set(
          dailyRef,
          {
            userId,
            date: entry.today,
            total: entry.dailyTotal,
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
      }

      // 3. Update each user document at most once
      const updatePayload: Record<string, any> = {
        ...(entry.extraUpdates || {}),
      };
      if (entry.xp > 0) {
        updatePayload.xp = FieldValue.increment(entry.xp);
        updatePayload.seasonXp = FieldValue.increment(entry.xp);
      }
      if (entry.ledgerIds && entry.ledgerIds.length > 0) {
        updatePayload.xpLedgerIds = FieldValue.arrayUnion(...entry.ledgerIds);
      }

      if (Object.keys(updatePayload).length > 0) {
        const userRef = db.collection('users').doc(userId);
        tx.update(userRef, updatePayload);
      }
    }
  }
}

export interface XpGrantResult {
  awarded: number;
  newTotalXp: number;
  newTotalSeasonXp: number;
}

export function applyXpGrantInTransaction(
  tx: FirebaseFirestore.Transaction,
  db: FirebaseFirestore.Firestore,
  ledgerId: string,
  userId: string,
  readState: GrantXpReadState,
  reason: string,
  today: string,
  meta?: Record<string, any>,
  extraUserFields?: Record<string, any>
): XpGrantResult {
  const acc = new XpTransactionAccumulator();
  const awarded = acc.addGrant(db, ledgerId, userId, readState, reason, today, meta);
  if (extraUserFields) {
    acc.setUserExtraFields(userId, extraUserFields);
  }
  acc.apply(tx, db);
  const totals = acc.getUserTotalXp(userId);
  return {
    awarded,
    newTotalXp: totals.newTotalXp || (readState.currentXp ?? 0) + awarded,
    newTotalSeasonXp: totals.newTotalSeasonXp || (readState.currentSeasonXp ?? 0) + awarded,
  };
}
