import { type Campaign } from '../../shared/campaigns';
import {
  doc,
  updateDoc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  onSnapshot,
  increment,
  serverTimestamp,
  writeBatch,
  arrayUnion,
  arrayRemove,
  runTransaction,
  setDoc,
  limit,
} from 'firebase/firestore';
import { db, auth } from '../firebase';
import { watchPrivateDetails } from '../../utils/watchPrivateDetails';
import {
  CampaignConfig,
  ExamPaperSubmission,
  CourseBountySummary,
  StudentVerificationStatus,
  BankDetails,
  PayoutRecord,
} from '../../types';
import { cleanOldFirebaseUrl } from '../utils';
import { createNotification } from './notifications';
import {
  campaignConfigDoc,
  courseBountiesCol,
  examPapersCol,
  payoutsCol,
  subscribeToUserPrivateDetails,
  tsToISO,
  userPrivateDetailsRef,
  usersCol,
  withCleanIdCard,
} from './shared';

// ─── Season 1 Campaign & Economy ───

const CAMPAIGN_CONFIG_CACHE_KEY = 'goboard_campaign_config_v1';
const DEFAULT_PAYDAY_STORAGE_KEY = 'goboard_default_payday_iso_v1';

function getPersistentDefaultPaydayIso(): string {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const existing = window.localStorage.getItem(DEFAULT_PAYDAY_STORAGE_KEY);
      if (existing && !Number.isNaN(new Date(existing).getTime())) {
        return existing;
      }
      const created = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
      window.localStorage.setItem(DEFAULT_PAYDAY_STORAGE_KEY, created);
      return created;
    }
  } catch {
    // Ignore storage access errors
  }
  return '2026-11-05T18:00:00.000Z';
}

export const DEFAULT_CAMPAIGN_CONFIG: CampaignConfig = {
  seasonNumber: 1,
  title: 'Season 1: Exam Question Paper Bounty',
  description: 'Collect exam question papers, earn 500 GoCoins per approved course, and get paid automatically on Payday!',
  rewardPerPaper: 500,
  nairaPer500Coins: 500,
  paydayDate: getPersistentDefaultPaydayIso(),
  isActive: true,
  maxSubmissionsPerCourse: 5,
};

function readCachedCampaignConfig(): CampaignConfig {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(CAMPAIGN_CONFIG_CACHE_KEY);
      if (raw) {
        return normalizeCampaignConfig(JSON.parse(raw));
      }
    }
  } catch {
    // Ignore parse/storage errors
  }
  return DEFAULT_CAMPAIGN_CONFIG;
}

function writeCachedCampaignConfig(config: CampaignConfig): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(CAMPAIGN_CONFIG_CACHE_KEY, JSON.stringify(config));
    }
  } catch {
    // Ignore storage errors
  }
}

export function normalizeCampaignConfig(raw?: Record<string, any> | null): CampaignConfig {
  if (!raw) return DEFAULT_CAMPAIGN_CONFIG;

  let paydayDate = DEFAULT_CAMPAIGN_CONFIG.paydayDate;
  const rawDate = raw.paydayDate;
  if (rawDate) {
    if (typeof rawDate?.toDate === 'function') {
      paydayDate = rawDate.toDate().toISOString();
    } else if (typeof rawDate?.seconds === 'number') {
      paydayDate = new Date(rawDate.seconds * 1000).toISOString();
    } else {
      const parsed = new Date(rawDate);
      if (!Number.isNaN(parsed.getTime())) {
        paydayDate = parsed.toISOString();
      }
    }
  }

  return {
    ...DEFAULT_CAMPAIGN_CONFIG,
    ...raw,
    seasonNumber: Number(raw.seasonNumber ?? DEFAULT_CAMPAIGN_CONFIG.seasonNumber),
    rewardPerPaper: Number(raw.rewardPerPaper ?? DEFAULT_CAMPAIGN_CONFIG.rewardPerPaper),
    nairaPer500Coins: Number(raw.nairaPer500Coins ?? DEFAULT_CAMPAIGN_CONFIG.nairaPer500Coins),
    maxSubmissionsPerCourse: Number(raw.maxSubmissionsPerCourse ?? DEFAULT_CAMPAIGN_CONFIG.maxSubmissionsPerCourse),
    isActive: raw.isActive ?? DEFAULT_CAMPAIGN_CONFIG.isActive,
    paydayDate,
  };
}

export function normalizeCourseCode(code: string): string {
  if (!code) return '';
  // Strip slashes and non-alphanumeric characters so it is always a safe Firestore doc ID
  const clean = code
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const match = clean.match(/^([A-Z]+)\s*(\d+[A-Z]?)$/);
  if (match) {
    return `${match[1]} ${match[2]}`;
  }
  return clean;
}

export async function getCampaignConfig(): Promise<CampaignConfig> {
  try {
    const snap = await getDoc(campaignConfigDoc);
    if (snap.exists()) {
      const normalized = normalizeCampaignConfig(snap.data());
      writeCachedCampaignConfig(normalized);
      return normalized;
    }
    return readCachedCampaignConfig();
  } catch (err) {
    console.warn('Failed to fetch campaign config, using cached/default:', err);
    return readCachedCampaignConfig();
  }
}

export function subscribeToCampaignConfig(callback: (config: CampaignConfig) => void) {
  // Emit cached/default immediately so UI has a stable date before network roundtrip
  callback(readCachedCampaignConfig());

  return onSnapshot(
    campaignConfigDoc,
    (snap) => {
      if (snap.exists()) {
        const normalized = normalizeCampaignConfig(snap.data());
        writeCachedCampaignConfig(normalized);
        callback(normalized);
      } else {
        callback(readCachedCampaignConfig());
      }
    },
    (err) => {
      console.warn('Campaign config listener fallback:', err);
      callback(readCachedCampaignConfig());
    }
  );
}

export async function updateCampaignConfig(
  updates: Partial<CampaignConfig>,
  adminUid: string
): Promise<void> {
  // Read-modify-write inside a transaction: merging against the localStorage
  // cache loses concurrent admin edits (two admins overlapping in time).
  const nextConfig = await runTransaction(db, async (tx) => {
    const snap = await tx.get(campaignConfigDoc);
    const current = snap.exists()
      ? normalizeCampaignConfig(snap.data() as Record<string, any>)
      : DEFAULT_CAMPAIGN_CONFIG;
    const merged = normalizeCampaignConfig({
      ...current,
      ...updates,
      updatedAt: new Date().toISOString(),
      updatedBy: adminUid,
    });
    tx.set(campaignConfigDoc, merged, { merge: true });
    return merged;
  });

  writeCachedCampaignConfig(nextConfig);
}

export function subscribeToCourseBounties(callback: (bounties: CourseBountySummary[]) => void) {
  const q = query(courseBountiesCol, orderBy('updatedAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const bounties = snap.docs.map(d => ({
        courseCode: d.id,
        ...d.data(),
      } as CourseBountySummary));
      callback(bounties);
    },
    (err) => {
      console.warn('subscribeToCourseBounties error:', err);
      callback([]);
    }
  );
}

function examPaperFromDoc(d: any): ExamPaperSubmission {
  const data = d.data();
  return {
    id: d.id,
    courseCode: data.courseCode || '',
    courseTitle: data.courseTitle || '',
    level: data.level || '',
    semester: data.semester || '',
    imageUrls: (data.imageUrls || []).map(cleanOldFirebaseUrl).filter(Boolean) as string[],
    authorUid: data.authorUid || '',
    displayName: data.displayName || 'Student',
    authorPhotoURL: cleanOldFirebaseUrl(data.authorPhotoURL) || null,
    slotNumber: data.slotNumber || 1,
    status: data.status || 'pending',
    rejectionReason: data.rejectionReason,
    createdAt: tsToISO(data.createdAt),
    reviewedAt: data.reviewedAt,
    reviewedBy: data.reviewedBy,
  };
}

export function subscribeToExamPapers(
  callback: (papers: ExamPaperSubmission[]) => void,
  statusFilter: 'all' | 'pending' | 'approved' = 'all'
) {
  const q = statusFilter === 'all'
    ? query(examPapersCol, orderBy('createdAt', 'desc'))
    : query(examPapersCol, where('status', '==', statusFilter));

  return onSnapshot(
    q,
    (snap) => {
      const papers = snap.docs
        .map(examPaperFromDoc)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      callback(papers);
    },
    (err) => {
      console.warn('subscribeToExamPapers error:', err);
      callback([]);
    }
  );
}

export function subscribeToUserExamPapers(
  userId: string,
  callback: (papers: ExamPaperSubmission[]) => void
) {
  const q = query(examPapersCol, where('authorUid', '==', userId));
  return onSnapshot(
    q,
    (snap) => {
      const papers = snap.docs
        .map(examPaperFromDoc)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      callback(papers);
    },
    (err) => {
      console.warn('subscribeToUserExamPapers error:', err);
      callback([]);
    }
  );
}

export async function submitExamPaper(
  data: {
    courseCode: string;
    courseTitle: string;
    level: string;
    semester: string;
    imageUrls: string[];
  },
  authorUid: string,
  displayName: string,
  authorPhotoURL?: string | null
): Promise<string> {
  const normalizedCode = normalizeCourseCode(data.courseCode);
  if (!normalizedCode) {
    throw new Error('Please enter a valid course code (e.g. CSC 301)');
  }

  const bountyDocRef = doc(db, 'courseBounties', normalizedCode);

  return await runTransaction(db, async (tx) => {
    const bountySnap = await tx.get(bountyDocRef);
    let currentCount = 0;
    let submittedUserIds: string[] = [];

    if (bountySnap.exists()) {
      const bData = bountySnap.data();
      if (bData.isCollected) {
        throw new Error(`Submissions for ${normalizedCode} have already been collected and closed.`);
      }
      submittedUserIds = bData.submittedUserIds || [];
      if (submittedUserIds.includes(authorUid)) {
        throw new Error(`You have already submitted an exam paper for ${normalizedCode}. Only 1 upload per student is allowed.`);
      }
      currentCount = bData.submissionCount || 0;
      if (currentCount >= 5) {
        throw new Error(`All 5 submission slots for ${normalizedCode} are currently full under review.`);
      }
    }

    const slotNumber = currentCount + 1;
    const newPaperRef = doc(examPapersCol);

    tx.set(newPaperRef, {
      courseCode: normalizedCode,
      courseTitle: data.courseTitle.trim(),
      level: data.level,
      semester: data.semester,
      imageUrls: data.imageUrls,
      authorUid,
      displayName,
      authorPhotoURL: authorPhotoURL || null,
      slotNumber,
      status: 'pending',
      createdAt: serverTimestamp(),
    });

    tx.set(
      bountyDocRef,
      {
        courseCode: normalizedCode,
        courseTitle: data.courseTitle.trim(),
        level: data.level,
        submissionCount: slotNumber,
        submittedUserIds: arrayUnion(authorUid),
        isCollected: false,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );

    return newPaperRef.id;
  });
}

export async function selectCoursePaperWinner(
  paperId: string,
  courseCode: string,
  winnerUid: string,
  rewardAmount = 500
): Promise<void> {
  const normalizedCode = normalizeCourseCode(courseCode);
  const paperRef = doc(db, 'examPapers', paperId);
  const bountyRef = doc(db, 'courseBounties', normalizedCode);
  const winnerUserRef = doc(db, 'users', winnerUid);

  // Use a transaction to guard against double-clicking or concurrent approvals
  await runTransaction(db, async (tx) => {
    const [paperSnap, bountySnap] = await Promise.all([
      tx.get(paperRef),
      tx.get(bountyRef),
    ]);

    if (!paperSnap.exists()) {
      throw new Error('Paper submission not found.');
    }
    if (paperSnap.data().status === 'approved') {
      throw new Error('This paper submission has already been approved.');
    }
    if (bountySnap.exists() && bountySnap.data().isCollected) {
      throw new Error(`A winner has already been selected for ${normalizedCode}.`);
    }

    const nowIso = new Date().toISOString();

    // 1. Mark winning paper as approved
    tx.update(paperRef, {
      status: 'approved',
      reviewedAt: nowIso,
    });

    // 2. Award GoCoins to winner
    tx.update(winnerUserRef, {
      goCoins: increment(rewardAmount),
      totalGoCoinsEarned: increment(rewardAmount),
    });

    // 3. Mark course as collected
    tx.set(
      bountyRef,
      {
        courseCode: normalizedCode,
        isCollected: true,
        winnerUid,
        winnerPaperId: paperId,
        updatedAt: nowIso,
      },
      { merge: true }
    );
  });

  // 4. Close all other pending submissions for this course (single-field query to avoid composite index)
  const coursePapersQuery = query(
    examPapersCol,
    where('courseCode', '==', normalizedCode)
  );
  const coursePapersSnap = await getDocs(coursePapersQuery);
  const otherPendingDocs = coursePapersSnap.docs.filter(
    (d) => d.id !== paperId && d.data().status === 'pending'
  );

  if (otherPendingDocs.length > 0) {
    const batch = writeBatch(db);
    const nowIso = new Date().toISOString();
    otherPendingDocs.forEach((d) => {
      batch.update(d.ref, {
        status: 'not_selected',
        reviewedAt: nowIso,
      });
    });
    await batch.commit();
  }

  // 5. Send notification to winner
  await createNotification({
    type: 'paper_approved',
    userId: winnerUid,
    triggerUid: 'ADMIN',
    triggerDisplayName: 'GoBoard Campaign',
    projectId: paperId,
    projectTitle: `${normalizedCode} Exam Paper`,
    message: `🎉 Your ${normalizedCode} exam paper was chosen as the winner! +${rewardAmount} GoCoins awarded to your wallet.`,
    previewText: `Congratulations! Your submission for ${normalizedCode} was selected based on lighting and upload speed.`,
    viewedAt: null,
    link: { type: 'campaign', id: paperId },
  });

  // 6. Send polite notification to other submitters
  for (const d of otherPendingDocs) {
    const data = d.data();
    if (data.authorUid && data.authorUid !== winnerUid) {
      await createNotification({
        type: 'paper_closed',
        userId: data.authorUid,
        triggerUid: 'ADMIN',
        triggerDisplayName: 'GoBoard Campaign',
        projectId: d.id,
        projectTitle: `${normalizedCode} Exam Paper`,
        message: `Another submission was chosen for ${normalizedCode} based on lighting and upload speed.`,
        previewText: `Thank you for contributing! Keep an eye on open course bounties to snap more papers.`,
        viewedAt: null,
        link: { type: 'campaign', id: d.id },
      });
    }
  }
}

export async function rejectCoursePaper(
  paperId: string,
  reason: string,
  courseCode: string,
  authorUid: string
): Promise<void> {
  const normalizedCode = normalizeCourseCode(courseCode);
  const paperRef = doc(db, 'examPapers', paperId);
  const bountyRef = doc(db, 'courseBounties', normalizedCode);

  await runTransaction(db, async (tx) => {
    const [paperSnap, bountySnap] = await Promise.all([
      tx.get(paperRef),
      tx.get(bountyRef),
    ]);

    if (!paperSnap.exists()) {
      throw new Error('Paper submission not found.');
    }
    if (paperSnap.data().status !== 'pending') {
      throw new Error('Only pending submissions can be rejected.');
    }

    const nowIso = new Date().toISOString();
    tx.update(paperRef, {
      status: 'rejected',
      rejectionReason: reason,
      reviewedAt: nowIso,
    });

    if (bountySnap.exists()) {
      const currentCount = bountySnap.data().submissionCount || 0;
      tx.update(bountyRef, {
        submissionCount: Math.max(0, currentCount - 1),
        submittedUserIds: arrayRemove(authorUid),
        updatedAt: nowIso,
      });
    }
  });

  await createNotification({
    type: 'rejection',
    userId: authorUid,
    triggerUid: 'ADMIN',
    triggerDisplayName: 'Admin',
    projectId: paperId,
    projectTitle: `${normalizedCode} Exam Paper`,
    message: `Your ${normalizedCode} paper submission was not accepted`,
    previewText: reason || 'Image was blurry or unreadable. Your slot has been reopened so you can re-upload a clearer photo.',
    viewedAt: null,
    link: { type: 'campaign', id: paperId },
  });
}

export function subscribeToPendingVerifications(callback: (users: any[]) => void) {
  let users: any[] = [];
  const details = watchPrivateDetails(() => callback(withCleanIdCard(details.merge(users))), subscribeToUserPrivateDetails);
  const q = query(usersCol, where('verificationStatus', '==', 'pending'));
  const unsub = onSnapshot(
    q,
    (snap) => {
      users = snap.docs.map(d => {
        const data = d.data();
        return {
          uid: d.id,
          ...data,
          photoURL: cleanOldFirebaseUrl(data.photoURL),
        };
      });
      details.watch(users.map((u) => u.uid));
    },
    (err) => {
      console.warn('subscribeToPendingVerifications error:', err);
      callback([]);
    }
  );
  return () => {
    unsub();
    details.stop();
  };
}

export function subscribeToUsersWithGoCoins(callback: (users: any[]) => void) {
  let users: any[] = [];
  const details = watchPrivateDetails(() => callback(withCleanIdCard(details.merge(users))), subscribeToUserPrivateDetails);
  const q = query(usersCol, where('goCoins', '>', 0));
  const unsub = onSnapshot(
    q,
    (snap) => {
      users = snap.docs
        .map(d => {
          const data = d.data();
          return {
            uid: d.id,
            ...data,
            photoURL: cleanOldFirebaseUrl(data.photoURL),
          };
        })
        .sort((a: any, b: any) => (b.goCoins || 0) - (a.goCoins || 0));
      details.watch(users.map((u) => u.uid));
    },
    (err) => {
      console.warn('subscribeToUsersWithGoCoins error:', err);
      callback([]);
    }
  );
  return () => {
    unsub();
    details.stop();
  };
}

export function subscribeToPayoutHistory(callback: (payouts: PayoutRecord[]) => void) {
  const q = query(payoutsCol, orderBy('paidAt', 'desc'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const records = snap.docs.map(d => ({
        id: d.id,
        ...d.data(),
      } as PayoutRecord));
      callback(records);
    },
    (err) => {
      console.warn('subscribeToPayoutHistory error:', err);
      callback([]);
    }
  );
}

export async function updateStudentVerification(
  userId: string,
  status: StudentVerificationStatus,
  rejectionReason?: string
): Promise<void> {
  const userRef = doc(db, 'users', userId);
  await updateDoc(userRef, {
    verificationStatus: status,
  });
  await setDoc(
    userPrivateDetailsRef(userId),
    { verificationRejectionReason: rejectionReason || null },
    { merge: true }
  );

  if (status === 'verified') {
    await createNotification({
      type: 'id_verified',
      userId,
      triggerUid: 'ADMIN',
      triggerDisplayName: 'GoBoard Admin',
      projectId: userId,
      projectTitle: 'Student ID Verification',
      message: '✅ Your Student ID has been verified! You are now qualified for Payday cashouts.',
      previewText: 'Your Verified GoUni Student badge is now active on your profile.',
      viewedAt: null,
      link: { type: 'profile', id: userId },
    });
  } else if (status === 'rejected') {
    await createNotification({
      type: 'id_rejected',
      userId,
      triggerUid: 'ADMIN',
      triggerDisplayName: 'GoBoard Admin',
      projectId: userId,
      projectTitle: 'Student ID Verification',
      message: '❌ Your Student ID card photo could not be verified.',
      previewText: rejectionReason || 'Please re-upload a clear photo of your student ID card.',
      viewedAt: null,
      link: { type: 'profile', id: userId },
    });
  }
}

export async function updateBankDetails(
  userId: string,
  bankDetails: BankDetails
): Promise<void> {
  await setDoc(
    userPrivateDetailsRef(userId),
    {
      bankDetails: {
        ...bankDetails,
        updatedAt: new Date().toISOString(),
      },
    },
    { merge: true }
  );
}

export async function updateDiscordProfile(
  userId: string,
  profileData: {
    bannerPreset?: string;
    bannerUrl?: string | null;
    bannerCustomGradient?: string | null;
    bio?: string;
    department?: string;
    academicLevel?: string;
    accentColor?: string;
  }
): Promise<void> {
  const userRef = doc(db, 'users', userId);
  await updateDoc(userRef, profileData);
}

export async function saveOnboardingDraftFields(
  userId: string,
  fields: {
    displayName?: string;
    department?: string;
    academicLevel?: string;
    interests?: string[];
  }
): Promise<void> {
  const userRef = doc(db, 'users', userId);
  await updateDoc(userRef, fields);
}

export async function markStudentAsPaid(
  studentUid: string,
  adminUid: string,
  coinsToDeduct: number,
  nairaAmount: number,
  bankDetails: BankDetails,
  seasonNumber = 1
): Promise<void> {
  if (coinsToDeduct <= 0) {
    throw new Error('Coins to deduct must be greater than 0.');
  }

  const studentRef = doc(db, 'users', studentUid);
  const payoutRef = doc(payoutsCol);

  await runTransaction(db, async (tx) => {
    const studentSnap = await tx.get(studentRef);
    if (!studentSnap.exists()) {
      throw new Error('Student profile not found.');
    }

    const studentData = studentSnap.data();
    const currentCoins = studentData.goCoins || 0;
    if (currentCoins < coinsToDeduct) {
      throw new Error(`Student only has ${currentCoins} GoCoins available.`);
    }

    const studentName = studentData.displayName || 'Student';

    // 1. Deduct paid coins safely
    tx.update(studentRef, {
      goCoins: currentCoins - coinsToDeduct,
    });

    // 2. Record payout log
    tx.set(payoutRef, {
      userId: studentUid,
      displayName: studentName,
      coinsPaid: coinsToDeduct,
      nairaAmount,
      bankDetails,
      seasonNumber,
      paidAt: new Date().toISOString(),
      paidBy: adminUid,
    });
  });

  // 3. Notify student
  await createNotification({
    type: 'payday_paid',
    userId: studentUid,
    triggerUid: adminUid,
    triggerDisplayName: 'GoBoard Payday',
    projectId: payoutRef.id,
    projectTitle: 'Payday Reward Paid',
    message: `🎉 Payday! ₦${nairaAmount.toLocaleString()} (${coinsToDeduct} GoCoins) has been transferred to your ${bankDetails.bankName} account.`,
    previewText: `Account: ${bankDetails.accountNumber} (${bankDetails.accountName})`,
    viewedAt: null,
    link: { type: 'profile', id: studentUid },
  });
}
