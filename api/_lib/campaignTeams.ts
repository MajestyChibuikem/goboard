import { campaignFromData, needsQualifier, type Campaign } from '../../shared/campaigns.js';
import {
  checkInvite,
  checkTeam,
  isCampaignRole,
  playerFromData,
  ROLE_LABEL,
  teamFromData,
  teamStage,
  type CampaignPlayer,
  type CampaignRole,
  type CampaignTeam,
  type TeamMember,
} from '../../shared/campaignTeams.js';
import {
  checkQualifierLinks,
  qualifierFromData,
  qualifierStage,
  QUALIFIER_FEEDBACK_MAX,
  type CampaignQualifier,
} from '../../shared/campaignQualifiers.js';
import { normalizeHandle } from '../../shared/handles.js';

// Every change to a campaign's teams and qualifiers (POST /api/quest-check with a team_*
// or qualifier_* action).
// Students and browsers can't write these documents, so a student is never on two teams
// and never on one they didn't accept, unless an admin paired them after teams locked.

class TeamError extends Error {
  constructor(message: string, public status = 409) {
    super(message);
  }
}

type Db = any;
interface Caller {
  uid: string;
  data: Record<string, any>;
  isAdmin: () => Promise<boolean>;
}
interface Notice {
  uid: string;
  message: string;
  preview: string;
}

const playerRef = (db: Db, campaignId: string, uid: string) => db.collection('campaignPlayers').doc(`${campaignId}__${uid}`);
const qualifierRef = (db: Db, campaignId: string, uid: string) => db.collection('campaignQualifiers').doc(`${campaignId}__${uid}`);
const nameOf = (user: Record<string, any>) => (user.handle ? `@${user.handle}` : String(user.displayName || 'Student'));
const byUid = <K extends 'name' | 'role'>(list: TeamMember[], key: K) =>
  Object.fromEntries(list.map((m) => [m.uid, m[key]]));

/** The stored form of a team's people. */
const teamFields = (members: TeamMember[], invites: TeamMember[]) => ({
  memberUids: members.map((m) => m.uid),
  memberRoles: byUid(members, 'role'),
  memberNames: byUid(members, 'name'),
  invitedUids: invites.map((m) => m.uid),
  inviteRoles: byUid(invites, 'role'),
  inviteNames: byUid(invites, 'name'),
});

const roster = (members: TeamMember[], exceptUid: string) =>
  members
    .filter((m) => m.uid !== exceptUid)
    .map((m) => `${m.name} (${ROLE_LABEL[m.role].toLowerCase()})`)
    .join(', ');

async function loadCampaign(db: Db, id: unknown): Promise<Campaign> {
  const campaignId = String(id || '').trim();
  const snap = campaignId ? await db.collection('campaigns').doc(campaignId).get() : null;
  if (!snap?.exists) throw new TeamError('That campaign no longer exists.', 404);
  const campaign = campaignFromData(snap.id, snap.data() || {});
  if (campaign.teamMode !== 'team') throw new TeamError(`${campaign.title} doesn't use teams.`, 400);
  return campaign;
}

function mustBeForming(campaign: Campaign, now: number) {
  const stage = teamStage(campaign, now);
  if (stage === 'locked') throw new TeamError(`Teams for ${campaign.title} are locked.`, 403);
  if (stage === 'over') throw new TeamError(`${campaign.title} isn't taking teams right now.`, 403);
}

function mustHaveXp(user: Record<string, any>, campaign: Campaign, who: string) {
  const xp = Number(user.xp) || 0;
  if (xp < campaign.minXp) throw new TeamError(`${who} at least ${campaign.minXp} XP to compete (now ${xp}).`, 403);
}

/** A team that has entered can't change: its entry lists the people who get the XP. */
async function mustNotHaveEntered(db: Db, teamIds: string[]) {
  for (const id of teamIds) {
    const entries = await db.collection('campaignSubmissions').where('teamId', '==', id).get();
    if (entries.docs.some((d: any) => d.data().status !== 'rejected')) {
      throw new TeamError("A team that has entered can't change. Reject its entry first.");
    }
  }
}

const readPlayer = async (tx: any, db: Db, campaignId: string, uid: string): Promise<CampaignPlayer | null> => {
  const snap = await tx.get(playerRef(db, campaignId, uid));
  return snap.exists ? playerFromData(snap.data()) : null;
};
const readTeam = async (tx: any, db: Db, id: string | null | undefined): Promise<(CampaignTeam & { declined: string[] }) | null> => {
  if (!id) return null;
  const snap = await tx.get(db.collection('campaignTeams').doc(id));
  if (!snap.exists) return null;
  return { ...teamFromData(snap.id, snap.data()), declined: snap.data().declinedUids || [] };
};

const readQualifier = async (tx: any, db: Db, campaignId: string, uid: string): Promise<CampaignQualifier | null> => {
  const snap = await tx.get(qualifierRef(db, campaignId, uid));
  return snap.exists ? qualifierFromData(snap.data()) : null;
};
/** The role someone passed the qualifier in, or null when the campaign has no qualifier. */
async function qualifiedRole(tx: any, db: Db, campaign: Campaign, uid: string, notPassed: string): Promise<CampaignRole | null> {
  if (!needsQualifier(campaign)) return null;
  const qualifier = await readQualifier(tx, db, campaign.id, uid);
  if (qualifier?.status !== 'passed') throw new TeamError(notPassed, 403);
  return qualifier.role;
}

/** Notifications are a courtesy: the change is already saved if one fails. */
async function notify(db: Db, campaign: Campaign, by: { uid: string; name: string }, notices: Notice[], now: number) {
  // Kept until teams lock, so an invitation doesn't vanish from the bell before it expires.
  const expires = Math.max(now + 2 * 86400000, teamStage(campaign, now) === 'forming' ? Date.parse(campaign.teamsLockAt) : 0);
  const results = await Promise.allSettled(
    notices
      .filter((n) => n.uid !== by.uid)
      .map((n) =>
        db.collection('users').doc(n.uid).collection('notifications').doc().set({
          type: 'campaign_team',
          userId: n.uid,
          triggerUid: by.uid,
          triggerDisplayName: by.name,
          projectId: campaign.id,
          projectTitle: campaign.title,
          message: n.message,
          previewText: n.preview,
          viewedAt: null,
          createdAt: new Date(now).toISOString(),
          expiresAt: new Date(expires).toISOString(),
          link: { type: 'campaign', id: 'team' },
        })
      )
  );
  for (const r of results) if (r.status === 'rejected') console.error('[teams] notification failed:', r.reason?.message || r.reason);
}

type Action = (db: Db, body: any, me: Caller, now: number) => Promise<{ campaign: Campaign; notices: Notice[]; byName?: string }>;

/** Sign up, or change role while not on a team with anyone else. */
const join: Action = async (db, body, me, now) => {
  const campaign = await loadCampaign(db, body.campaignId);
  mustBeForming(campaign, now);
  if (!needsQualifier(campaign) && !isCampaignRole(body.role)) throw new TeamError('Choose your role.', 400);
  mustHaveXp(me.data, campaign, 'You need');
  await db.runTransaction(async (tx: any) => {
    const passedAs = await qualifiedRole(tx, db, campaign, me.uid, 'Pass the qualifier to sign up.');
    const mine: TeamMember = { uid: me.uid, name: nameOf(me.data), role: passedAs ?? body.role };
    const player = await readPlayer(tx, db, campaign.id, me.uid);
    const team = await readTeam(tx, db, player?.teamId);
    if (team && (team.members.length > 1 || team.invites.length > 0)) {
      throw new TeamError('Leave your team or cancel your invitations before changing your role.');
    }
    if (team) tx.update(db.collection('campaignTeams').doc(team.id), teamFields([mine], []));
    tx.set(playerRef(db, campaign.id, me.uid), {
      ...mine,
      campaignId: campaign.id,
      teamId: team?.id ?? null,
      joinedAt: new Date(now).toISOString(),
    });
  });
  return { campaign, notices: [] };
};

const invite: Action = async (db, body, me, now) => {
  const campaign = await loadCampaign(db, body.campaignId);
  mustBeForming(campaign, now);
  if (!needsQualifier(campaign) && !isCampaignRole(body.role)) throw new TeamError('Choose a role for your teammate.', 400);
  const handle = normalizeHandle(body.handle);
  if (!handle || handle.includes('/')) throw new TeamError("Enter your teammate's GoBoard handle.", 400);
  const handleSnap = await db.collection('handles').doc(handle).get();
  const uid: string | undefined = handleSnap.exists ? handleSnap.data()?.uid : undefined;
  const userSnap = uid ? await db.collection('users').doc(uid).get() : null;
  if (!uid || !userSnap?.exists) throw new TeamError(`No GoBoard student has the handle @${handle}.`, 404);
  if (uid === me.uid) throw new TeamError("You're already on your own team.", 400);
  mustHaveXp(userSnap.data() || {}, campaign, `@${handle} needs`);
  let guest: TeamMember = { uid, name: `@${handle}`, role: body.role };

  let mates: TeamMember[] = [];
  await db.runTransaction(async (tx: any) => {
    const player = await readPlayer(tx, db, campaign.id, me.uid);
    if (!player) throw new TeamError('Sign up with your own role first.', 400);
    const passedAs = await qualifiedRole(tx, db, campaign, uid, `${guest.name} hasn't passed the qualifier yet.`);
    if (passedAs) guest = { ...guest, role: passedAs };
    const team = await readTeam(tx, db, player.teamId);
    const theirs = await readPlayer(tx, db, campaign.id, uid);
    const theirTeam = await readTeam(tx, db, theirs?.teamId);
    if (team?.members.some((m) => m.uid === uid)) throw new TeamError(`${guest.name} is already on your team.`);
    if (team?.invites.some((m) => m.uid === uid)) throw new TeamError(`${guest.name} already has your invitation.`);
    if (team?.declined.includes(uid)) throw new TeamError(`${guest.name} declined your invitation.`);
    if (theirTeam && theirTeam.members.length > 1) throw new TeamError(`${guest.name} is already on a team.`);
    const members = team?.members ?? [{ uid: me.uid, name: player.name, role: player.role }];
    const invites = team?.invites ?? [];
    const problem = checkInvite([...members, ...invites], guest.role, campaign);
    if (problem) throw new TeamError(problem);

    const ref = team ? db.collection('campaignTeams').doc(team.id) : db.collection('campaignTeams').doc();
    if (team) tx.update(ref, teamFields(members, [...invites, guest]));
    else {
      tx.set(ref, { campaignId: campaign.id, ...teamFields(members, [guest]), declinedUids: [], createdAt: new Date(now).toISOString() });
      tx.update(playerRef(db, campaign.id, me.uid), { teamId: ref.id });
    }
    mates = members;
  });
  const names = roster(mates, uid);
  return {
    campaign,
    notices: [{ uid, message: `${nameOf(me.data)} invited you to a team for ${campaign.title}`, preview: `As ${ROLE_LABEL[guest.role].toLowerCase()}, with ${names}. Accept or decline before teams lock.` }],
  };
};

const cancelInvite: Action = async (db, body, me, now) => {
  const campaign = await loadCampaign(db, body.campaignId);
  mustBeForming(campaign, now);
  await db.runTransaction(async (tx: any) => {
    const player = await readPlayer(tx, db, campaign.id, me.uid);
    const team = await readTeam(tx, db, player?.teamId);
    if (!team?.invites.some((m) => m.uid === body.uid)) throw new TeamError('That invitation is no longer open.', 404);
    tx.update(db.collection('campaignTeams').doc(team.id), teamFields(team.members, team.invites.filter((m) => m.uid !== body.uid)));
  });
  return { campaign, notices: [] };
};

const respond: Action = async (db, body, me, now) => {
  const teamId = String(body.teamId || '').trim();
  const teamSnap = teamId ? await db.collection('campaignTeams').doc(teamId).get() : null;
  const gone = () => new TeamError('That invitation is no longer open.', 404);
  if (!teamSnap?.exists) throw gone();
  const campaign = await loadCampaign(db, teamSnap.data().campaignId);
  mustBeForming(campaign, now);
  const accept = body.accept === true;
  if (accept) mustHaveXp(me.data, campaign, 'You need');
  await mustNotHaveEntered(db, [teamId]);

  let notices: Notice[] = [];
  await db.runTransaction(async (tx: any) => {
    notices = [];
    const team = await readTeam(tx, db, teamId);
    const asked = team?.invites.find((m) => m.uid === me.uid);
    if (!team || !asked) throw gone();
    const player = await readPlayer(tx, db, campaign.id, me.uid);
    const old = await readTeam(tx, db, player?.teamId);
    if (accept) await qualifiedRole(tx, db, campaign, me.uid, 'Pass the qualifier before joining a team.');
    // Every other open invitation, so those teams learn the place is free.
    const others = accept
      ? (await tx.get(db.collection('campaignTeams').where('invitedUids', 'array-contains', me.uid))).docs
      : [];

    const ref = db.collection('campaignTeams').doc(teamId);
    const rest = team.invites.filter((m) => m.uid !== me.uid);
    const mine: TeamMember = { ...asked, name: nameOf(me.data) };
    const tell = (list: TeamMember[], message: string, preview: string) =>
      notices.push(...list.map((m) => ({ uid: m.uid, message, preview })));

    if (!accept) {
      tx.update(ref, { ...teamFields(team.members, rest), declinedUids: [...team.declined, me.uid] });
      tell(team.members, `${mine.name} declined your team invitation`, 'You can invite someone else before teams lock.');
      return;
    }
    if (old && old.members.length > 1) throw new TeamError("You're already on a team. Leave it before joining another.");
    if (team.members.length >= campaign.maxTeamSize) throw new TeamError('That team is full.');

    for (const d of others) {
      if (d.id === teamId || d.id === old?.id || d.data().campaignId !== campaign.id) continue;
      const other = teamFromData(d.id, d.data());
      tx.update(db.collection('campaignTeams').doc(d.id), teamFields(other.members, other.invites.filter((m) => m.uid !== me.uid)));
      tell(other.members, `${mine.name} joined another team`, 'You can invite someone else before teams lock.');
    }
    if (old) tx.delete(db.collection('campaignTeams').doc(old.id));
    tx.update(ref, teamFields([...team.members, mine], rest));
    tx.set(playerRef(db, campaign.id, me.uid), {
      ...mine,
      campaignId: campaign.id,
      teamId,
      joinedAt: new Date(now).toISOString(),
    });
    tell(team.members, `${mine.name} joined your team`, `${ROLE_LABEL[mine.role]} for ${campaign.title}`);
  });
  return { campaign, notices };
};

/** Leave the team but stay signed up, or (withdraw) leave the campaign. */
const leave: Action = async (db, body, me, now) => {
  const campaign = await loadCampaign(db, body.campaignId);
  mustBeForming(campaign, now);
  let notices: Notice[] = [];
  await db.runTransaction(async (tx: any) => {
    notices = [];
    const player = await readPlayer(tx, db, campaign.id, me.uid);
    if (!player) throw new TeamError("You haven't signed up for this campaign.", 404);
    const team = await readTeam(tx, db, player.teamId);
    if (team) {
      const ref = db.collection('campaignTeams').doc(team.id);
      const rest = team.members.filter((m) => m.uid !== me.uid);
      if (rest.length === 0) tx.delete(ref);
      else tx.update(ref, teamFields(rest, team.invites));
      notices = rest.map((m) => ({ uid: m.uid, message: `${player.name} left your team`, preview: 'You can invite someone else before teams lock.' }));
    }
    const ref = playerRef(db, campaign.id, me.uid);
    if (body.withdraw === true) tx.delete(ref);
    else tx.update(ref, { teamId: null });
  });
  return { campaign, notices };
};

async function mustBeAdminAfterLock(me: Caller, campaign: Campaign, now: number) {
  if (!(await me.isAdmin())) throw new TeamError('Only administrators can pair up teams.', 403);
  const stage = teamStage(campaign, now);
  if (stage === 'forming') throw new TeamError('Students can still form teams. Pair them up after teams lock, or move that date.');
  if (stage === 'over') throw new TeamError(`${campaign.title} isn't open, so its teams can't change.`);
}

/** Puts signed-up students on one team. Existing teams can grow or merge, never lose anyone. */
const adminMake: Action = async (db, body, me, now) => {
  const campaign = await loadCampaign(db, body.campaignId);
  await mustBeAdminAfterLock(me, campaign, now);
  const uids = [...new Set((Array.isArray(body.uids) ? body.uids : []).map(String))] as string[];
  if (uids.length > campaign.maxTeamSize) throw new TeamError(`Teams have at most ${campaign.maxTeamSize} people.`, 400);

  const before = await Promise.all(uids.map((uid) => playerRef(db, campaign.id, uid).get()));
  await mustNotHaveEntered(db, [...new Set(before.map((s: any) => s.data()?.teamId).filter(Boolean))] as string[]);

  let members: TeamMember[] = [];
  await db.runTransaction(async (tx: any) => {
    const players: CampaignPlayer[] = [];
    for (const uid of uids) {
      const p = await readPlayer(tx, db, campaign.id, uid);
      if (!p) throw new TeamError("Someone in that team hasn't signed up. Refresh and try again.");
      await qualifiedRole(tx, db, campaign, uid, `${p.name} hasn't passed the qualifier.`);
      players.push(p);
    }
    const teams: CampaignTeam[] = [];
    for (const id of new Set(players.map((p) => p.teamId))) {
      const team = await readTeam(tx, db, id);
      if (team) teams.push(team);
    }
    const lost = teams.flatMap((t) => t.members).find((m) => !uids.includes(m.uid));
    if (lost) throw new TeamError(`That would leave ${lost.name} without a team. Split their team first.`);
    if (teams.length === 1 && teams[0].members.length === uids.length) throw new TeamError('They are already a team.');
    members = players.map(({ uid, name, role }) => ({ uid, name, role }));
    const problem = checkTeam(members, campaign);
    if (problem) throw new TeamError(problem.replace(', including you. Yours has', '. This one has').replace('Your team needs', 'The team needs'));

    const ref = db.collection('campaignTeams').doc();
    for (const t of teams) tx.delete(db.collection('campaignTeams').doc(t.id));
    tx.set(ref, { campaignId: campaign.id, ...teamFields(members, []), declinedUids: [], pairedBy: me.uid, createdAt: new Date(now).toISOString() });
    for (const uid of uids) tx.update(playerRef(db, campaign.id, uid), { teamId: ref.id });
  });
  return {
    campaign,
    byName: 'GoBoard Campaign',
    notices: members.map((m) => ({ uid: m.uid, message: `Your team for ${campaign.title} is ready`, preview: `You're with ${roster(members, m.uid)}.` })),
  };
};

/** Undoes a team, so its members can be paired again. */
const adminSplit: Action = async (db, body, me, now) => {
  const teamId = String(body.teamId || '').trim();
  const snap = teamId ? await db.collection('campaignTeams').doc(teamId).get() : null;
  if (!snap?.exists) throw new TeamError('That team no longer exists.', 404);
  const campaign = await loadCampaign(db, snap.data().campaignId);
  await mustBeAdminAfterLock(me, campaign, now);
  await mustNotHaveEntered(db, [teamId]);
  let members: TeamMember[] = [];
  await db.runTransaction(async (tx: any) => {
    const team = await readTeam(tx, db, teamId);
    if (!team) throw new TeamError('That team no longer exists.', 404);
    members = team.members;
    tx.delete(db.collection('campaignTeams').doc(teamId));
    for (const m of members) tx.update(playerRef(db, campaign.id, m.uid), { teamId: null });
  });
  return {
    campaign,
    byName: 'GoBoard Campaign',
    notices: members.map((m) => ({ uid: m.uid, message: `Your team for ${campaign.title} was split up`, preview: 'An admin will put you on another team.' })),
  };
};

/** A student sends their qualifier, or sends it again before it closes. */
const qualifierSubmit: Action = async (db, body, me, now) => {
  const campaign = await loadCampaign(db, body.campaignId);
  const stage = qualifierStage(campaign, now);
  if (stage === 'none') throw new TeamError(`${campaign.title} has no qualifier right now.`, 400);
  if (stage === 'closed') throw new TeamError(`The qualifier for ${campaign.title} has closed.`, 403);
  if (!isCampaignRole(body.role)) throw new TeamError('Choose your role.', 400);
  const role: CampaignRole = body.role;
  mustHaveXp(me.data, campaign, 'You need');
  const { links, error } = checkQualifierLinks(role, body.links);
  if (error) throw new TeamError(error, 400);
  await db.runTransaction(async (tx: any) => {
    const before = await readQualifier(tx, db, campaign.id, me.uid);
    if (before?.status === 'passed') throw new TeamError('You already passed the qualifier.');
    tx.set(qualifierRef(db, campaign.id, me.uid), {
      campaignId: campaign.id,
      uid: me.uid,
      name: nameOf(me.data),
      role,
      links,
      status: 'pending',
      feedback: before?.feedback ?? '',
      submittedAt: new Date(now).toISOString(),
    });
  });
  return { campaign, notices: [] };
};

/** An admin passes a qualifier, which signs the student up, or says what to fix. */
const qualifierReview: Action = async (db, body, me, now) => {
  const campaign = await loadCampaign(db, body.campaignId);
  if (!(await me.isAdmin())) throw new TeamError('Only administrators can review qualifiers.', 403);
  const stage = qualifierStage(campaign, now);
  if (stage === 'none') throw new TeamError(`${campaign.title} isn't open, so its qualifiers can't change.`);
  const uid = String(body.uid || '').trim();
  const pass = body.pass === true;
  const feedback = String(body.feedback || '').trim().slice(0, QUALIFIER_FEEDBACK_MAX);
  if (!uid) throw new TeamError('Choose whose qualifier to review.', 400);
  if (!pass && !feedback) throw new TeamError('Say what they should fix.', 400);

  let role: CampaignRole = 'other';
  await db.runTransaction(async (tx: any) => {
    const qualifier = await readQualifier(tx, db, campaign.id, uid);
    if (!qualifier) throw new TeamError('That qualifier no longer exists.', 404);
    // Otherwise work nobody looked at could pass.
    if (qualifier.submittedAt !== body.submittedAt) throw new TeamError(`${qualifier.name} just sent new work. Look at it before you decide.`);
    if (pass && qualifier.status === 'passed') throw new TeamError(`${qualifier.name} already passed.`);
    const player = await readPlayer(tx, db, campaign.id, uid);
    const team = await readTeam(tx, db, player?.teamId);
    if (!pass && team && team.members.length > 1) throw new TeamError(`${qualifier.name} is already on a team, so this can't be undone.`);
    role = qualifier.role;

    tx.update(qualifierRef(db, campaign.id, uid), {
      status: pass ? 'passed' : 'not_yet',
      feedback: pass ? '' : feedback,
      reviewedAt: new Date(now).toISOString(),
      reviewedBy: me.uid,
    });
    if (pass && !team) {
      tx.set(playerRef(db, campaign.id, uid), {
        uid,
        name: qualifier.name,
        role,
        campaignId: campaign.id,
        teamId: null,
        joinedAt: new Date(now).toISOString(),
      });
    }
    if (!pass && player) tx.delete(playerRef(db, campaign.id, uid));
    if (!pass && team) tx.delete(db.collection('campaignTeams').doc(team.id));
  });
  const next = teamStage(campaign, now) === 'forming' ? 'Invite teammates before teams lock.' : 'An admin will put you on a team.';
  const notice: Notice = pass
    ? { uid, message: `You qualified for ${campaign.title}`, preview: `You're in as ${ROLE_LABEL[role].toLowerCase()}. ${next}` }
    : {
        uid,
        message: stage === 'open' ? `Your qualifier for ${campaign.title} needs changes` : `You didn't qualify for ${campaign.title}`,
        preview: feedback.slice(0, 200),
      };
  return { campaign, byName: 'GoBoard Campaign', notices: [notice] };
};

const ACTIONS: Record<string, Action> = {
  qualifier_submit: qualifierSubmit,
  qualifier_review: qualifierReview,
  team_join: join,
  team_invite: invite,
  team_cancel_invite: cancelInvite,
  team_respond: respond,
  team_leave: leave,
  team_admin_make: adminMake,
  team_admin_split: adminSplit,
};

export const isTeamAction = (action: unknown): action is string => typeof action === 'string' && Object.hasOwn(ACTIONS, action);

export async function handleTeamAction(db: Db, action: string, body: any, me: Caller, res: any, now = Date.now()) {
  try {
    const { campaign, notices, byName } = await ACTIONS[action](db, body, me, now);
    await notify(db, campaign, { uid: me.uid, name: byName ?? nameOf(me.data) }, notices, now);
    return res.status(200).json({ success: true });
  } catch (err) {
    if (err instanceof TeamError) return res.status(err.status).json({ success: false, error: err.message });
    throw err;
  }
}
