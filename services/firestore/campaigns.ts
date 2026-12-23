import {
  campaignFromData,
  validateCampaign,
  PUBLIC_CAMPAIGN_STATUSES,
  LEGACY_CAMPAIGN_ID,
  type Campaign,
  type CampaignStatus,
} from '../../shared/campaigns';
import {
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  writeBatch,
  arrayUnion,
  arrayRemove,
  runTransaction,
  setDoc,
  limit,
  getCountFromServer,
} from 'firebase/firestore';
import { auth } from '../firebase';
import { db } from '../firestoreDb';
import { approveCampaignSubmissionOnServer } from '../xpClient';
import { CampaignSubmission } from '../../types';
import { cleanOldFirebaseUrl } from '../utils';
import { checkTeam, isCampaignRole, isHttpsUrl, isPullRequestUrl, type CampaignRole } from '../../shared/campaignTeams';
import { createNotification, findUserByDisplayName } from './notifications';
import { resolveProfileUid } from './profiles';
import {
  campaignSubmissionsCol,
  campaignsCol,
  tsToISO,
  usersCol,
} from './shared';
import { uploadToCloudinary } from './uploads';

// ─── Campaigns (written in the admin editor) ───

async function campaignTitleFor(campaignId?: string): Promise<string> {
  try {
    const snap = await getDoc(doc(campaignsCol, campaignId || LEGACY_CAMPAIGN_ID));
    if (snap.exists()) return String(snap.data().title || 'the campaign');
  } catch {
    // fall through
  }
  return 'the campaign';
}

/**
 * Live list of campaigns. Students see open, judging and closed ones; admins
 * (includeHidden) also see drafts and archived ones.
 */
export function subscribeToCampaigns(
  callback: (campaigns: Campaign[]) => void,
  opts: { includeHidden?: boolean } = {}
) {
  const q = opts.includeHidden
    ? query(campaignsCol)
    : query(campaignsCol, where('status', 'in', PUBLIC_CAMPAIGN_STATUSES));
  return onSnapshot(
    q,
    (snap) => callback(snap.docs.map((d) => campaignFromData(d.id, d.data()))),
    (err) => {
      console.warn('subscribeToCampaigns error:', err);
      callback([]);
    }
  );
}

const toTimestamp = (iso: string) => (iso ? Timestamp.fromDate(new Date(iso)) : null);

/**
 * Creates or updates a campaign. A new campaign's id is its slug; creating one whose
 * slug is already used fails instead of overwriting it.
 */
export async function saveCampaign(campaign: Campaign, adminUid: string, isNew: boolean): Promise<string> {
  const problems = validateCampaign(campaign);
  if (problems.length) throw new Error(problems[0]);

  const id = isNew ? campaign.slug : campaign.id;
  const ref = doc(campaignsCol, id);
  const { id: _omit, updatedAt: _u, updatedBy: _b, ...rest } = campaign;
  const data = {
    ...rest,
    title: rest.title.trim(),
    tagline: rest.tagline.trim(),
    rubric: rest.rubric.map((r) => ({ label: r.label.trim(), points: Number(r.points) || 0 })),
    rewards: rest.rewards.map((r) => r.trim()).filter(Boolean),
    opensAt: toTimestamp(rest.opensAt),
    closesAt: toTimestamp(rest.closesAt),
    judgingEndsAt: toTimestamp(rest.judgingEndsAt),
    updatedAt: serverTimestamp(),
    updatedBy: adminUid,
  };

  if (isNew) {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (snap.exists()) throw new Error(`A campaign with the slug "${id}" already exists.`);
      tx.set(ref, { ...data, createdAt: serverTimestamp() });
    });
  } else {
    await setDoc(ref, data, { merge: true });
  }
  return id;
}

export async function setCampaignStatus(campaign: Campaign, status: CampaignStatus, adminUid: string): Promise<void> {
  const problems = validateCampaign({ ...campaign, status });
  if (problems.length) throw new Error(problems[0]);
  await updateDoc(doc(campaignsCol, campaign.id), {
    status,
    updatedAt: serverTimestamp(),
    updatedBy: adminUid,
  });
}

/** How many entries a campaign has (admins only). */
export async function countCampaignEntries(campaignId: string): Promise<number> {
  const snap = await getCountFromServer(query(campaignSubmissionsCol, where('campaignId', '==', campaignId)));
  return snap.data().count;
}

/**
 * Permanently deletes a draft or archived campaign. With `withEntries`, its entries are
 * deleted too (otherwise they stay, unlinked, in the admin entry list).
 */
export async function deleteCampaign(campaign: Campaign, opts: { withEntries: boolean }): Promise<number> {
  if (campaign.status !== 'draft' && campaign.status !== 'archived') {
    throw new Error('Archive the campaign before deleting it.');
  }
  let removed = 0;
  if (opts.withEntries) {
    const entries = await getDocs(query(campaignSubmissionsCol, where('campaignId', '==', campaign.id)));
    for (let i = 0; i < entries.docs.length; i += 400) {
      const batch = writeBatch(db);
      entries.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
    removed = entries.size;
  }
  await deleteDoc(doc(campaignsCol, campaign.id));
  return removed;
}

// ─── Campaign submissions ───

function campaignSubmissionFromDoc(docSnap: any): CampaignSubmission {
  const d = docSnap.data();
  const teamSize = d.teamSize === 'team' || d.teamSize === 'duo' ? d.teamSize : 'solo';
  const memberUids: string[] = teamSize === 'team' && Array.isArray(d.memberUids) ? d.memberUids : [];
  return {
    id: docSnap.id,
    campaignId: d.campaignId || LEGACY_CAMPAIGN_ID,
    authorUid: d.authorUid || '',
    displayName: d.displayName || 'Student',
    authorPhotoURL: cleanOldFirebaseUrl(d.authorPhotoURL) || null,
    teamSize,
    members: memberUids.map((uid) => ({
      uid,
      name: String(d.memberNames?.[uid] || 'Student'),
      role: isCampaignRole(d.memberRoles?.[uid]) ? d.memberRoles[uid] : 'other',
    })),
    partnerUsername: d.partnerUsername || null,
    partnerUid: d.partnerUid || null,
    repoUrl: d.repoUrl || '',
    figmaUrl: d.figmaUrl || '',
    appUrl: typeof d.appUrl === 'string' && isHttpsUrl(d.appUrl) ? d.appUrl : null,
    changeUrls: Array.isArray(d.changeUrls) ? d.changeUrls.filter(isPullRequestUrl) : [],
    pitchSummary: d.pitchSummary || '',
    screenshots: Array.isArray(d.screenshots)
      ? (d.screenshots.map(cleanOldFirebaseUrl).filter(Boolean) as string[])
      : [],
    likes: Number(d.likes) || 0,
    votedUserIds: Array.isArray(d.votedUserIds) ? d.votedUserIds : [],
    status: d.status || 'pending',
    rejectionReason: d.rejectionReason || undefined,
    createdAt: tsToISO(d.createdAt),
    reviewedAt: d.reviewedAt || undefined,
    reviewedBy: d.reviewedBy || undefined,
  };
}

export interface TeammateInput {
  handle: string;
  role: CampaignRole;
}

/**
 * Finds each teammate's account and checks the team can enter. Everyone needs the
 * campaign's entry XP, not only the person filling in the form.
 */
async function resolveTeam(
  campaign: Campaign,
  author: { uid: string; name: string; role: CampaignRole },
  teammates: TeammateInput[]
): Promise<Array<{ uid: string; name: string; role: CampaignRole }>> {
  const others = await Promise.all(
    teammates.map(async ({ handle, role }) => {
      const key = handle.trim().replace(/^@/, '').toLowerCase();
      const uid = key ? await resolveProfileUid(key) : null;
      const snap = uid ? await getDoc(doc(usersCol, uid)) : null;
      if (!uid || !snap?.exists()) throw new Error(`No GoBoard student has the handle @${key}.`);
      const xp = Number(snap.data().xp) || 0;
      if (xp < campaign.minXp) {
        throw new Error(`@${key} has ${xp} XP. Everyone on the team needs at least ${campaign.minXp}.`);
      }
      return { uid, name: `@${key}`, role };
    })
  );
  const members = [author, ...others];
  const problem = checkTeam(members, campaign);
  if (problem) throw new Error(problem);
  return members;
}

export async function submitCampaignDesign(params: {
  campaign: Campaign;
  authorUid: string;
  displayName: string;
  authorPhotoURL?: string | null;
  teamSize: 'solo' | 'duo';
  partnerUsername?: string;
  /** For 'team' campaigns: what the person entering is called and does, and their teammates. */
  authorHandle?: string | null;
  authorRole?: CampaignRole;
  teammates?: TeammateInput[];
  repoUrl: string;
  figmaUrl: string;
  appUrl?: string;
  changeUrls?: string[];
  pitchSummary: string;
  screenshotFiles?: File[];
}): Promise<string> {
  const { campaign } = params;
  // One active entry per student per campaign.
  const existingQ = query(
    campaignSubmissionsCol,
    where('authorUid', '==', params.authorUid),
    where('campaignId', '==', campaign.id)
  );
  const isTeam = campaign.teamMode === 'team';
  const [existingSnap, asMember] = await Promise.all([
    getDocs(existingQ),
    isTeam
      ? getDocs(query(campaignSubmissionsCol, where('memberUids', 'array-contains', params.authorUid)))
      : Promise.resolve(null),
  ]);
  const activeExisting = [...existingSnap.docs, ...(asMember?.docs || [])].find(
    (d) =>
      d.data().campaignId === campaign.id &&
      (d.data().status === 'pending' || d.data().status === 'approved' || d.data().status === 'winner')
  );
  if (activeExisting) {
    throw new Error(
      activeExisting.data().authorUid === params.authorUid
        ? `You already have an active entry for ${campaign.title}.`
        : `You're already on a team for ${campaign.title}.`
    );
  }
  const members = isTeam
    ? await resolveTeam(
        campaign,
        {
          uid: params.authorUid,
          name: params.authorHandle ? `@${params.authorHandle}` : params.displayName,
          role: params.authorRole || 'other',
        },
        params.teammates || []
      )
    : [];

  // Upload screenshots to Cloudinary if provided
  const uploadedUrls: string[] = [];
  if (Array.isArray(params.screenshotFiles) && params.screenshotFiles.length > 0) {
    for (const file of params.screenshotFiles.slice(0, 5)) {
      const url = await uploadToCloudinary(file);
      uploadedUrls.push(url);
    }
  }

  const teamSize = isTeam ? 'team' : campaign.teamMode === 'solo' ? 'solo' : params.teamSize;

  // Resolve partnerUid if duo
  let partnerUid: string | null = null;
  const cleanPartner = (params.partnerUsername || '').replace(/^@/, '').trim();
  if (teamSize === 'duo' && cleanPartner) {
    try {
      const ghQ = query(
        usersCol,
        where('githubUsernameLower', '==', cleanPartner.toLowerCase()),
        limit(1)
      );
      const ghSnap = await getDocs(ghQ);
      if (!ghSnap.empty) {
        partnerUid = ghSnap.docs[0].id;
      } else {
        const byName = await findUserByDisplayName(cleanPartner);
        if (byName) partnerUid = byName.uid;
      }
    } catch {
      // Optional resolution
    }
  }

  const docRef = await addDoc(campaignSubmissionsCol, {
    campaignId: campaign.id,
    authorUid: params.authorUid,
    displayName: params.displayName,
    authorPhotoURL: params.authorPhotoURL || null,
    teamSize,
    partnerUsername: teamSize === 'duo' && cleanPartner ? cleanPartner : null,
    partnerUid: teamSize === 'duo' ? partnerUid : null,
    repoUrl: params.repoUrl.trim(),
    figmaUrl: params.figmaUrl.trim(),
    // Left out unless the campaign uses them, so older kinds of entry look as they did.
    ...(isTeam && {
      memberUids: members.map((m) => m.uid),
      memberRoles: Object.fromEntries(members.map((m) => [m.uid, m.role])),
      memberNames: Object.fromEntries(members.map((m) => [m.uid, m.name])),
    }),
    ...(campaign.needsAppUrl && { appUrl: (params.appUrl || '').trim() }),
    ...(campaign.maxChanges > 0 && { changeUrls: params.changeUrls || [] }),
    pitchSummary: params.pitchSummary.trim(),
    screenshots: uploadedUrls,
    likes: 0,
    votedUserIds: [],
    status: 'pending',
    createdAt: serverTimestamp(),
  });

  return docRef.id;
}

export function subscribeToCampaignSubmissions(
  callback: (submissions: CampaignSubmission[]) => void,
  filterStatus: 'approved_or_winner' | 'pending' | 'all' = 'approved_or_winner',
  currentUserId?: string,
  campaignId?: string
) {
  let q;
  if (filterStatus === 'pending') {
    q = query(campaignSubmissionsCol, where('status', '==', 'pending'));
  } else if (filterStatus === 'all') {
    q = query(campaignSubmissionsCol, orderBy('createdAt', 'desc'));
  } else if (campaignId) {
    q = query(
      campaignSubmissionsCol,
      where('campaignId', '==', campaignId),
      where('status', 'in', ['approved', 'winner'])
    );
  } else {
    q = query(campaignSubmissionsCol, where('status', 'in', ['approved', 'winner']));
  }
  const inCampaign = (s: CampaignSubmission) => !campaignId || s.campaignId === campaignId;

  // Students also see their own entry (whatever its status) next to the public ones.
  // That comes from a second live listener rather than a fresh query on every update:
  // listeners are only charged for documents that change, a query re-reads them all.
  const withOwn = filterStatus === 'approved_or_winner' && !!currentUserId;
  let publicItems: CampaignSubmission[] | null = null;
  // Entries this student sent in, and team entries they're on.
  const own: Record<'authorUid' | 'memberUids', CampaignSubmission[]> = { authorUid: [], memberUids: [] };

  const emit = () => {
    if (publicItems === null) return;
    const items = [...publicItems];
    for (const mine of [...own.authorUid, ...own.memberUids]) {
      if (inCampaign(mine) && !items.some((x) => x.id === mine.id)) items.push(mine);
    }
    items.sort((a, b) => {
      if (a.status === 'winner' && b.status !== 'winner') return -1;
      if (b.status === 'winner' && a.status !== 'winner') return 1;
      if (b.likes !== a.likes) return b.likes - a.likes;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
    callback(items);
  };

  const unsubPublic = onSnapshot(
    q,
    (snap) => {
      publicItems = snap.docs.map(campaignSubmissionFromDoc).filter(inCampaign);
      emit();
    },
    (err) => {
      console.warn('subscribeToCampaignSubmissions error:', err);
      callback([]);
    }
  );

  const listenOwn = (field: 'authorUid' | 'memberUids') =>
    onSnapshot(
      query(campaignSubmissionsCol, where(field, field === 'authorUid' ? '==' : 'array-contains', currentUserId)),
      (snap) => {
        own[field] = snap.docs.map(campaignSubmissionFromDoc);
        emit();
      },
      () => {
        // Own entries are a nice-to-have; the public list still shows
      }
    );
  const unsubOwn = withOwn ? [listenOwn('authorUid'), listenOwn('memberUids')] : [];

  const unsub = () => {
    unsubPublic();
    unsubOwn.forEach((stop) => stop());
  };

  return unsub;
}

export async function toggleCampaignSubmissionVote(
  submissionId: string,
  userId: string
): Promise<boolean> {
  const subRef = doc(campaignSubmissionsCol, submissionId);
  return await runTransaction(db, async (tx) => {
    const snap = await tx.get(subRef);
    if (!snap.exists()) throw new Error('Submission not found');
    const data = snap.data();
    const team: string[] = Array.isArray(data.memberUids) ? data.memberUids : [];
    if (data.authorUid === userId || (data.partnerUid && data.partnerUid === userId) || team.includes(userId)) {
      throw new Error('You cannot vote for your own campaign submission.');
    }
    const votedUserIds: string[] = Array.isArray(data.votedUserIds) ? data.votedUserIds : [];
    const alreadyVoted = votedUserIds.includes(userId);
    const currentLikes = Number(data.likes) || 0;

    if (alreadyVoted) {
      tx.update(subRef, {
        likes: Math.max(0, currentLikes - 1),
        votedUserIds: arrayRemove(userId),
      });
      return false;
    } else {
      tx.update(subRef, {
        likes: currentLikes + 1,
        votedUserIds: arrayUnion(userId),
      });
      return true;
    }
  });
}

/** Who hears about a decision on an entry: the person who sent it in and their team. */
const entryRecipients = (data: any): string[] => [
  ...new Set<string>([data.authorUid, ...(data.teamSize === 'team' && Array.isArray(data.memberUids) ? data.memberUids : [])]),
].filter(Boolean);

export async function approveCampaignSubmission(
  submissionId: string,
  adminUid: string
): Promise<void> {
  const subRef = doc(campaignSubmissionsCol, submissionId);
  const snap = await getDoc(subRef);
  if (!snap.exists()) throw new Error('Submission not found');
  const data = snap.data();

  await approveCampaignSubmissionOnServer(submissionId);
  const title = await campaignTitleFor(data.campaignId);

  for (const userId of entryRecipients(data)) {
    await createNotification({
      type: 'campaign_approved',
      userId,
      triggerUid: adminUid,
      triggerDisplayName: 'GoBoard Campaign',
      projectId: submissionId,
      projectTitle: title,
      message: `🎉 Your ${title} entry is approved and live in the showcase! (+50 XP)`,
      previewText: data.pitchSummary?.slice(0, 100) || 'View in Campaign Hub',
      viewedAt: null,
      link: { type: 'campaign', id: submissionId },
    });
  }
}

export async function rejectCampaignSubmission(
  submissionId: string,
  adminUid: string,
  reason: string
): Promise<void> {
  const subRef = doc(campaignSubmissionsCol, submissionId);
  const snap = await getDoc(subRef);
  if (!snap.exists()) throw new Error('Submission not found');
  const data = snap.data();

  const title = await campaignTitleFor(data.campaignId);
  await updateDoc(subRef, {
    status: 'rejected',
    rejectionReason: reason.trim() || 'Did not meet design brief requirements.',
    reviewedAt: new Date().toISOString(),
    reviewedBy: adminUid,
  });

  for (const userId of entryRecipients(data)) {
    await createNotification({
      type: 'campaign_rejected',
      userId,
      triggerUid: adminUid,
      triggerDisplayName: 'GoBoard Campaign',
      projectId: submissionId,
      projectTitle: title,
      message: `Your ${title} entry needs revision.`,
      previewText: reason.trim() || 'Check the Campaign Hub for feedback.',
      viewedAt: null,
      link: { type: 'campaign', id: submissionId },
    });
  }
}

export async function markCampaignSubmissionWinner(
  submissionId: string,
  adminUid: string
): Promise<void> {
  const subRef = doc(campaignSubmissionsCol, submissionId);
  await updateDoc(subRef, {
    status: 'winner',
    reviewedAt: new Date().toISOString(),
    reviewedBy: adminUid,
  });
}
