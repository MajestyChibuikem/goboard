import { getQuestConfig, GOBOARD_REPO_FULL_NAME, GOBOARD_REPO_URL, type QuestId } from '../shared/questsConfig.js';
import { XP_VALUES as XP_VALUES_STATIC } from './_lib/xpRules.js';
import { syncBadgesSafe } from './_lib/badges.js';
import { handleTeamAction, isTeamAction } from './_lib/campaignTeams.js';
import { handleScoreAction, isScoreAction } from './_lib/campaignScores.js';
import { postToDiscord } from './_lib/discord.js';
import { campaignFromData, campaignPhase, LEGACY_CAMPAIGN_ID, TEAM_SIZE_MAX } from '../shared/campaigns.js';
import {
  normalizeFileContent,
  checkTwoLineScript,
  isPwdCommand,
  isListAllLongCommand,
  isGouniLabCommand,
  checkBabyStepsReadme,
  rateLimitMessage,
  repoListIncludes,
} from './_lib/questGrading.js';

interface TaskCheckResult {
  taskId: string;
  title: string;
  filePath: string;
  passed: boolean;
  reason: string;
}

interface GitHubResponse {
  status: number;
  data: any;
  rateLimited: boolean;
  rateLimitReset: number | null;
}

function getGitHubHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'GoBoard-Quest-Checker/1.0',
  };
  const token = process.env.GITHUB_TOKEN || process.env.VITE_GITHUB_TOKEN;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function fetchGitHubJson(path: string): Promise<GitHubResponse> {
  const res = await fetch(`https://api.github.com${path}`, {
    headers: getGitHubHeaders(),
    cache: 'no-store',
  });
  let data: any = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  const remaining = res.headers.get('x-ratelimit-remaining');
  const reset = res.headers.get('x-ratelimit-reset');
  const rateLimited = res.status === 429 || (res.status === 403 && remaining === '0');
  return { status: res.status, data, rateLimited, rateLimitReset: reset ? Number(reset) : null };
}

/** Thrown when GitHub rate-limits us; the handler turns it into a 429 with a retry hint. */
class GitHubRateLimitError extends Error {
  constructor(public resetEpochSec: number | null) {
    super(rateLimitMessage(resetEpochSec));
  }
}

function assertNotRateLimited(res: GitHubResponse) {
  if (res.rateLimited) throw new GitHubRateLimitError(res.rateLimitReset);
}

const enc = encodeURIComponent;

/**
 * Resolves the latest commit on the default branch. Fetching files at that exact commit
 * avoids GitHub's cached "contents" responses, so a check right after a push sees the push.
 */
async function getHeadSha(owner: string, repo: string, defaultBranch: string): Promise<string | null> {
  const res = await fetchGitHubJson(`/repos/${enc(owner)}/${enc(repo)}/commits/${enc(defaultBranch)}`);
  assertNotRateLimited(res);
  return res.status === 200 && typeof res.data?.sha === 'string' ? res.data.sha : null;
}

async function fetchRepoFileDecoded(
  owner: string,
  repo: string,
  filePath: string,
  ref: string | null
): Promise<{ exists: boolean; content: string; status: number }> {
  const encodedPath = filePath.split('/').map((segment) => enc(segment)).join('/');
  const query = ref ? `?ref=${enc(ref)}` : '';
  const res = await fetchGitHubJson(`/repos/${enc(owner)}/${enc(repo)}/contents/${encodedPath}${query}`);
  assertNotRateLimited(res);
  const { status, data } = res;
  if (status !== 200 || !data || Array.isArray(data) || typeof data.content !== 'string') {
    return { exists: false, content: '', status };
  }
  const decoded = normalizeFileContent(
    Buffer.from(data.content.replace(/\s/g, ''), 'base64').toString('utf-8')
  );
  return { exists: true, content: decoded, status: 200 };
}

interface RepoLookup {
  ok: boolean;
  reason: string;
  name: string;
  htmlUrl: string;
  headSha: string | null;
}

async function lookupGoQuestsRepo(username: string): Promise<RepoLookup> {
  const repoName = 'GoQuests';
  const repoRes = await fetchGitHubJson(`/repos/${enc(username)}/${enc(repoName)}`);
  assertNotRateLimited(repoRes);
  const fallbackUrl = `https://github.com/${username}/${repoName}`;

  if (repoRes.status !== 200 || !repoRes.data) {
    const reason =
      repoRes.status >= 500
        ? 'GitHub is temporarily unavailable. Please retry shortly.'
        : `Repository "${username}/${repoName}" was not found. Make sure it is named "GoQuests" and is set to Public.`;
    return { ok: false, reason, name: repoName, htmlUrl: fallbackUrl, headSha: null };
  }
  if (repoRes.data.fork) {
    return {
      ok: false,
      reason: `Repository "${username}/${repoName}" is a fork. You must create your own original repository.`,
      name: repoName,
      htmlUrl: fallbackUrl,
      headSha: null,
    };
  }
  if (repoRes.data.private) {
    return {
      ok: false,
      reason: `Repository "${username}/${repoName}" is private. Please change its visibility to Public.`,
      name: repoName,
      htmlUrl: fallbackUrl,
      headSha: null,
    };
  }
  const name = repoRes.data.name || repoName;
  const headSha = await getHeadSha(username, name, repoRes.data.default_branch || 'main');
  return { ok: true, reason: '', name, htmlUrl: repoRes.data.html_url || fallbackUrl, headSha };
}

async function gradeQuest1BabySteps(username: string): Promise<{
  results: TaskCheckResult[];
  repoUrl: string;
}> {
  const repo = await lookupGoQuestsRepo(username);
  if (!repo.ok) {
    return {
      repoUrl: repo.htmlUrl,
      results: [
        { taskId: 'repo_exists', title: 'Public Repository "GoQuests"', filePath: 'GoQuests/', passed: false, reason: repo.reason },
        {
          taskId: 'readme_baby_steps',
          title: 'Initialize README.md with "Baby Steps"',
          filePath: 'README.md',
          passed: false,
          reason: 'Waiting for public GoQuests repository to be created first.',
        },
      ],
    };
  }

  const results: TaskCheckResult[] = [
    {
      taskId: 'repo_exists',
      title: 'Public Repository "GoQuests"',
      filePath: 'GoQuests/',
      passed: true,
      reason: `Found public, original repository ${username}/${repo.name}.`,
    },
  ];

  let readme = await fetchRepoFileDecoded(username, repo.name, 'README.md', repo.headSha);
  if (!readme.exists) {
    // GitHub's README endpoint finds any casing or extension (readme.md, README, README.markdown...)
    const query = repo.headSha ? `?ref=${enc(repo.headSha)}` : '';
    const ghReadme = await fetchGitHubJson(`/repos/${enc(username)}/${enc(repo.name)}/readme${query}`);
    assertNotRateLimited(ghReadme);
    if (ghReadme.status === 200 && typeof ghReadme.data?.content === 'string') {
      readme = {
        exists: true,
        content: normalizeFileContent(
          Buffer.from(ghReadme.data.content.replace(/\s/g, ''), 'base64').toString('utf-8')
        ),
        status: 200,
      };
    }
  }

  const readmeCheck = readme.exists
    ? checkBabyStepsReadme(readme.content)
    : { passed: false, reason: 'README.md not found in the root of GoQuests.' };
  results.push({
    taskId: 'readme_baby_steps',
    title: 'Initialize README.md with "Baby Steps"',
    filePath: 'README.md',
    ...readmeCheck,
  });

  return { results, repoUrl: repo.htmlUrl };
}

const QUEST2_TASKS = [
  { taskId: 'dir_readme', title: 'Directory README', filePath: '0x00-shell_basics/README.md' },
  { taskId: 'task_0_pwd', title: 'Where am I?', filePath: '0x00-shell_basics/0-current_working_directory' },
  { taskId: 'task_1_listit', title: 'What’s in there?', filePath: '0x00-shell_basics/1-listit' },
  { taskId: 'task_2_gouni_lab', title: 'The GoUni Lab', filePath: '0x00-shell_basics/2-gouni_lab' },
] as const;

async function gradeQuest2ShellBasics(username: string): Promise<{
  results: TaskCheckResult[];
  repoUrl: string;
}> {
  const repo = await lookupGoQuestsRepo(username);
  if (!repo.ok) {
    const failReason = repo.reason.includes('was not found')
      ? `Public repository "${username}/GoQuests" not found. Complete Quest 01 first.`
      : repo.reason;
    return {
      repoUrl: repo.htmlUrl,
      results: QUEST2_TASKS.map((t) => ({ ...t, passed: false, reason: failReason })),
    };
  }

  const [dirReadme, file0, file1, file2] = await Promise.all(
    QUEST2_TASKS.map((t) => fetchRepoFileDecoded(username, repo.name, t.filePath, repo.headSha))
  );

  const results: TaskCheckResult[] = [];

  // Directory README
  const readmeLen = dirReadme.content.trim().length;
  results.push({
    ...QUEST2_TASKS[0],
    passed: dirReadme.exists && readmeLen >= 10,
    reason: !dirReadme.exists
      ? 'File 0x00-shell_basics/README.md was not found.'
      : readmeLen < 10
      ? `0x00-shell_basics/README.md is too short (${readmeLen} chars, minimum 10).`
      : '0x00-shell_basics/README.md exists and is non-empty.',
  });

  // Task 0: pwd
  const check0 = checkTwoLineScript(file0, QUEST2_TASKS[1].filePath);
  results.push({
    ...QUEST2_TASKS[1],
    passed: check0.ok && isPwdCommand(check0.command),
    reason: !check0.ok
      ? check0.error!
      : isPwdCommand(check0.command)
      ? 'Bash shebang and pwd command verified.'
      : 'Line 2 must use the exact command to print the current working directory.',
  });

  // Task 1: list everything in long format
  const check1 = checkTwoLineScript(file1, QUEST2_TASKS[2].filePath);
  results.push({
    ...QUEST2_TASKS[2],
    passed: check1.ok && isListAllLongCommand(check1.command),
    reason: !check1.ok
      ? check1.error!
      : isListAllLongCommand(check1.command)
      ? 'Bash shebang and ls hidden + long format flags verified.'
      : 'Line 2 must list all files (including hidden "." files) in long format using ls flags.',
  });

  // Task 2: mkdir && touch
  const check2 = checkTwoLineScript(file2, QUEST2_TASKS[3].filePath);
  results.push({
    ...QUEST2_TASKS[3],
    passed: check2.ok && isGouniLabCommand(check2.command),
    reason: !check2.ok
      ? check2.error!
      : isGouniLabCommand(check2.command)
      ? 'Bash shebang and chained mkdir && touch command verified.'
      : 'Line 2 must chain directory creation (mkdir /tmp/gouni_lab) and file creation (touch /tmp/gouni_lab/ready.txt) with &&.',
  });

  return { results, repoUrl: repo.htmlUrl };
}

function parseGitHubOwnerRepo(urlStr: string): { owner: string; repo: string } | null {
  try {
    const cleaned = urlStr.trim().replace(/\.git$/, '').replace(/\/+$/, '');
    const match = cleaned.match(/github\.com\/([^/]+)\/([^/?#]+)/i);
    if (!match) return null;
    return { owner: match[1], repo: match[2] };
  } catch {
    return null;
  }
}

// ── Side quests graded from GitHub activity (stars / watches) ──

const MAX_LIST_PAGES = 10; // 1,000 repos

/**
 * Walks a user's public repo list (starred or subscriptions) looking for the GoBoard
 * repo. Starred lists are sorted newest-first, so a fresh star is on page 1.
 */
async function userListHasRepo(username: string, list: 'starred' | 'subscriptions', fullName: string): Promise<boolean> {
  for (let page = 1; page <= MAX_LIST_PAGES; page++) {
    const sort = list === 'starred' ? '&sort=created&direction=desc' : '';
    const res = await fetchGitHubJson(`/users/${enc(username)}/${list}?per_page=100&page=${page}${sort}`);
    assertNotRateLimited(res);
    if (res.status !== 200 || !Array.isArray(res.data)) return false;
    if (repoListIncludes(res.data, fullName)) return true;
    if (res.data.length < 100) return false;
  }
  return false;
}

async function gradeGitHubSideQuest(
  questId: 'quest_3_stargazer' | 'quest_4_watcher',
  username: string
): Promise<{ repoUrl?: string; results: TaskCheckResult[] }> {
  const isStar = questId === 'quest_3_stargazer';
  const passed = await userListHasRepo(username, isStar ? 'starred' : 'subscriptions', GOBOARD_REPO_FULL_NAME);
  return {
    repoUrl: GOBOARD_REPO_URL,
    results: [
      {
        taskId: isStar ? 'starred_goboard' : 'watching_goboard',
        title: isStar ? 'Star the GoBoard repository' : 'Watch the GoBoard repository',
        filePath: GOBOARD_REPO_FULL_NAME,
        passed,
        reason: passed
          ? isStar
            ? `@${username} has starred ${GOBOARD_REPO_FULL_NAME}.`
            : `@${username} is watching ${GOBOARD_REPO_FULL_NAME}.`
          : isStar
          ? `No star from @${username} on ${GOBOARD_REPO_FULL_NAME} yet. Star it, then run the checker again (GitHub can take a minute to update).`
          : `@${username} isn't watching ${GOBOARD_REPO_FULL_NAME} yet. Click Watch → All Activity, then run the checker again.`,
      },
    ],
  };
}

const QUEST_XP: Record<QuestId, number> = {
  quest_1_baby_steps: XP_VALUES_STATIC.QUEST_1_BABY_STEPS,
  quest_2_shell_basics: XP_VALUES_STATIC.QUEST_2_SHELL_BASICS,
  quest_3_stargazer: XP_VALUES_STATIC.QUEST_3_STARGAZER,
  quest_4_watcher: XP_VALUES_STATIC.QUEST_4_WATCHER,
};

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const [
      { FieldValue },
      { getAdminDb, verifyAuth, hasServiceAccountCredentials, getVerifiedGitHubId, isAdminCaller },
      { XP_VALUES },
      { getTodayString, readXpGrantState, applyXpGrantInTransaction, XpTransactionAccumulator },
    ] = await Promise.all([
      import('firebase-admin/firestore'),
      import('./_lib/admin.js'),
      import('./_lib/xpRules.js'),
      import('./_lib/ledger.js'),
    ]);

    let body: any;
    try {
      body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    } catch {
      return res.status(400).json({ success: false, error: 'Invalid JSON body.' });
    }
    const action = body.action || 'check_quest';

    if (!hasServiceAccountCredentials()) {
      console.error('[quest-check] Firebase Admin credentials are not configured.');
      return res.status(503).json({
        success: false,
        error: 'The quest service is temporarily unavailable. Please try again later.',
      });
    }

    let authResult: Awaited<ReturnType<typeof verifyAuth>>;
    try {
      authResult = await verifyAuth(req);
    } catch (err: any) {
      return res.status(err?.status || 401).json({
        success: false,
        error: err?.message || 'Unauthorized: Invalid or missing token.',
      });
    }
    const uid = authResult.uid;

    const adminDb = getAdminDb();
    const userSnap = await adminDb.collection('users').doc(uid).get();
    if (!userSnap.exists) {
      return res.status(404).json({ success: false, error: 'User profile not found.' });
    }
    const userData: Record<string, any> = userSnap.data() || {};

    // ── Campaign teams: qualifiers, sign up, invite, accept, and admin pairing ──
    if (isTeamAction(action)) {
      const me = { uid, data: userData, isAdmin: () => isAdminCaller(authResult, adminDb, userData) };
      return await handleTeamAction(adminDb, action, body, me, res);
    }

    // ── Campaign judging: scores against the rubric ──
    if (isScoreAction(action)) {
      const me = { uid, data: userData, isAdmin: () => isAdminCaller(authResult, adminDb, userData) };
      return await handleScoreAction(adminDb, action, body, me, res);
    }

    // ── Action 3: Admin Approve Campaign Submission (+50 XP) ──
    if (action === 'approve_campaign_submission') {
      if (!(await isAdminCaller(authResult, adminDb, userData))) {
        return res.status(403).json({
          success: false,
          error: 'Only administrators can approve campaign submissions.',
        });
      }

      const submissionId = String(body.submissionId || '').trim();
      if (!submissionId) {
        return res.status(400).json({ success: false, error: 'submissionId is required.' });
      }

      const subRef = adminDb.collection('campaignSubmissions').doc(submissionId);
      const subSnap = await subRef.get();
      if (!subSnap.exists) {
        return res.status(404).json({ success: false, error: 'Campaign submission not found.' });
      }

      const subData = subSnap.data()!;
      const authorUid: string = subData.authorUid;
      // Everyone on the entry earns the same XP. Member lists only count on team
      // entries: the rules check them there, and the admin sees them before approving.
      const members: string[] = subData.teamSize === 'team' && Array.isArray(subData.memberUids) ? subData.memberUids : [];
      if (members.length > TEAM_SIZE_MAX) {
        return res.status(400).json({ success: false, error: `This entry lists more than ${TEAM_SIZE_MAX} people.` });
      }
      const recipients = [...new Set([authorUid, subData.partnerUid, ...members].filter(Boolean))] as string[];

      // One team per student per campaign. A student can't see other teams' pending
      // entries, so the entry form can't check their teammates; this does.
      for (const memberUid of members) {
        const others = await adminDb.collection('campaignSubmissions').where('memberUids', 'array-contains', memberUid).get();
        const clash = others.docs.find(
          (d) =>
            d.id !== submissionId &&
            d.data().campaignId === subData.campaignId &&
            ['approved', 'winner'].includes(d.data().status)
        );
        if (clash) {
          const name = subData.memberNames?.[memberUid] || 'A team member';
          return res.status(409).json({
            success: false,
            error: `${name} is already on another approved team in this campaign. Reject this entry or ask the team to change it.`,
          });
        }
      }
      const today = getTodayString();

      let totalAwarded = 0;
      await adminDb.runTransaction(async (tx) => {
        totalAwarded = 0;
        // All reads come before any write in a transaction.
        const reads = [];
        for (const recipient of recipients) {
          reads.push(
            await readXpGrantState(
              tx,
              adminDb,
              `campaign_approve_${submissionId}_${recipient}`,
              recipient,
              XP_VALUES.CAMPAIGN_SUBMISSION_APPROVED,
              today,
              true
            )
          );
        }

        const acc = new XpTransactionAccumulator();
        recipients.forEach((recipient, i) => {
          totalAwarded += acc.addGrant(
            adminDb,
            `campaign_approve_${submissionId}_${recipient}`,
            recipient,
            reads[i],
            'CAMPAIGN_SUBMISSION_APPROVED',
            today,
            recipient === authorUid ? { submissionId } : { submissionId, role: 'partner' }
          );
        });

        tx.update(subRef, {
          status: 'approved',
          reviewedAt: new Date().toISOString(),
          reviewedBy: uid,
        });

        acc.apply(tx, adminDb);
      });

      return res.status(200).json({
        success: true,
        awarded: totalAwarded,
      });
    }

    // ── Action 4: Admin announces a campaign status change on Discord ──
    if (action === 'announce_campaign') {
      if (!(await isAdminCaller(authResult, adminDb, userData))) {
        return res.status(403).json({ success: false, error: 'Only administrators can announce campaigns.' });
      }
      const campaignId = String(body.campaignId || '').trim();
      if (!campaignId) return res.status(400).json({ success: false, error: 'campaignId is required.' });
      const ref = adminDb.collection('campaigns').doc(campaignId);
      const snap = await ref.get();
      if (!snap.exists) return res.status(404).json({ success: false, error: 'Campaign not found.' });
      const campaign = campaignFromData(snap.id, snap.data() || {});
      const phase = campaign.status;
      if (phase !== 'open' && phase !== 'judging' && phase !== 'closed') {
        return res.status(200).json({ success: true, announced: false });
      }
      // Each phase is announced once, even if an admin toggles the status back and forth.
      const already: string[] = Array.isArray(snap.data()?.announcedPhases) ? snap.data()!.announcedPhases : [];
      if (already.includes(phase)) return res.status(200).json({ success: true, announced: false });
      await ref.update({ announcedPhases: FieldValue.arrayUnion(phase) });
      await postToDiscord({
        kind: 'campaign',
        phase,
        title: campaign.title,
        tagline: campaign.tagline,
        closesAt: campaign.closesAt || null,
      });
      return res.status(200).json({ success: true, announced: true });
    }

    // ── Action 2: Validate Campaign Submission Repo ──
    if (action === 'validate_campaign_repo') {
      const campaignId = String(body.campaignId || LEGACY_CAMPAIGN_ID).trim();
      const campaignSnap = await adminDb.collection('campaigns').doc(campaignId).get();
      if (!campaignSnap.exists) {
        return res.status(404).json({ success: false, error: 'That campaign no longer exists.' });
      }
      const campaign = campaignFromData(campaignSnap.id, campaignSnap.data() || {});
      const isAdmin = await isAdminCaller(authResult, adminDb, userData);

      if (!isAdmin && campaignPhase(campaign) !== 'open') {
        return res.status(403).json({ success: false, error: `${campaign.title} is not taking entries right now.` });
      }

      const userXp = Number(userData.xp) || 0;
      if (userXp < campaign.minXp && !isAdmin) {
        return res.status(403).json({
          success: false,
          error: `You need at least ${campaign.minXp} XP to enter ${campaign.title} (you have ${userXp} XP).`,
        });
      }

      const repoUrl = String(body.repoUrl || '').trim();
      const figmaUrl = String(body.figmaUrl || '').trim();
      const parsed = parseGitHubOwnerRepo(repoUrl);

      if (!parsed) {
        return res.status(400).json({
          success: false,
          error: 'Please enter a valid public GitHub repository URL (e.g. https://github.com/username/my-entry).',
        });
      }

      let linkOk = false;
      try {
        const u = new URL(figmaUrl);
        linkOk = u.protocol === 'https:' && !!u.hostname;
      } catch {
        linkOk = false;
      }
      if (!linkOk) {
        return res.status(400).json({
          success: false,
          error: `Please enter a valid https link for your ${campaign.linkLabel}.`,
        });
      }

      const repoCheck = await fetchGitHubJson(
        `/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}`
      );

      if (repoCheck.rateLimited) {
        return res.status(429).json({
          success: false,
          error: rateLimitMessage(repoCheck.rateLimitReset),
        });
      }
      if (repoCheck.status >= 500) {
        return res.status(502).json({
          success: false,
          error: 'GitHub service is temporarily unreachable. Please retry shortly.',
        });
      }

      // Campaigns that build on an existing app expect a fork of it.
      const refusedFork = repoCheck.data?.fork === true && !campaign.allowForks;
      if (repoCheck.status !== 200 || !repoCheck.data || repoCheck.data.private || refusedFork) {
        return res.status(400).json({
          success: false,
          error:
            refusedFork
              ? 'Your submission repository cannot be a fork. Please create an original public repository.'
              : 'Could not access that GitHub repository. Make sure it exists and is set to Public.',
        });
      }

      // Check README.md for pitch (>= 80 words)
      const readmeRes = await fetchGitHubJson(
        `/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}/readme`
      );

      if (readmeRes.status !== 200 || !readmeRes.data?.content) {
        return res.status(400).json({
          success: false,
          error:
            campaign.minReadmeWords > 0
              ? `Your GitHub repository must include a README.md with your pitch (at least ${campaign.minReadmeWords} words).`
              : 'Your GitHub repository must include a README.md.',
        });
      }

      const readmeText = Buffer.from(readmeRes.data.content.replace(/\s/g, ''), 'base64')
        .toString('utf-8')
        .trim();
      const words = readmeText.split(/\s+/).filter(Boolean);
      if (words.length < campaign.minReadmeWords) {
        return res.status(400).json({
          success: false,
          error: `Your README.md has ${words.length} words. Please write at least ${campaign.minReadmeWords} words explaining your entry.`,
          wordCount: words.length,
        });
      }

      return res.status(200).json({
        success: true,
        valid: true,
        wordCount: words.length,
        repoFullName: repoCheck.data.full_name,
        repoHtmlUrl: repoCheck.data.html_url,
      });
    }

    // ── Action 1: Check Active Technical Quest ──
    const questConfig = getQuestConfig(String(body.questId || ''));
    if (!questConfig) {
      return res.status(400).json({ error: `Unknown questId: ${String(body.questId || '')}` });
    }
    const questId: QuestId = questConfig.id;

    // Quests are graded against the GitHub account linked through OAuth (Firebase Auth),
    // never a username the student typed or sent in the request.
    const verifiedGitHubId = getVerifiedGitHubId(authResult);
    if (!verifiedGitHubId) {
      return res.status(403).json({
        success: false,
        error:
          'Connect your GitHub account with the "Connect GitHub" button (GitHub sign-in) before running the Quest Checker.',
      });
    }

    const ghUserRes = await fetchGitHubJson(`/user/${encodeURIComponent(verifiedGitHubId)}`);
    if (ghUserRes.rateLimited) {
      return res.status(429).json({
        success: false,
        error: rateLimitMessage(ghUserRes.rateLimitReset),
      });
    }
    if (ghUserRes.status !== 200 || typeof ghUserRes.data?.login !== 'string') {
      return res.status(502).json({
        success: false,
        error: 'Could not look up your GitHub account. Please retry shortly.',
      });
    }
    const githubUsername: string = ghUserRes.data.login;

    const completedQuests: string[] = Array.isArray(userData.completedQuests)
      ? userData.completedQuests
      : [];

    const prerequisite = questConfig.prerequisiteQuestId;
    if (prerequisite && !completedQuests.includes(prerequisite)) {
      const prereqTitle = getQuestConfig(prerequisite)?.title || prerequisite;
      return res.status(403).json({
        success: false,
        error: `Locked: Complete "${prereqTitle}" first to unlock ${questConfig.title}.`,
      });
    }

    const grade =
      questId === 'quest_1_baby_steps'
        ? await gradeQuest1BabySteps(githubUsername)
        : questId === 'quest_2_shell_basics'
        ? await gradeQuest2ShellBasics(githubUsername)
        : await gradeGitHubSideQuest(questId, githubUsername);

    const allPassed = grade.results.every((r) => r.passed);
    const alreadyCompleted = completedQuests.includes(questId);
    const rewardAmount = QUEST_XP[questId];

    let xpAwarded = 0;
    let newTotalXp = Number(userData.xp) || 0;
    let newTotalSeasonXp = Number(userData.seasonXp) || 0;

    if (allPassed) {
      const today = getTodayString();
      const ledgerId = `quest_${questId}_${uid}`;

      const grantResult = await adminDb.runTransaction(async (tx) => {
        const readState = await readXpGrantState(
          tx,
          adminDb,
          ledgerId,
          uid,
          rewardAmount,
          today,
          true // Bypass daily cap for one-time quest curriculum milestones
        );

        return applyXpGrantInTransaction(
          tx,
          adminDb,
          ledgerId,
          uid,
          readState,
          `QUEST_COMPLETED:${questId}`,
          today,
          { questId, githubUsername, githubId: verifiedGitHubId },
          {
            completedQuests: FieldValue.arrayUnion(questId),
          }
        );
      });
      xpAwarded = grantResult.awarded;
      newTotalXp = grantResult.newTotalXp;
      newTotalSeasonXp = grantResult.newTotalSeasonXp;
    }
    const newBadges = allPassed ? await syncBadgesSafe(adminDb, uid) : [];
    if (xpAwarded > 0) {
      await postToDiscord({
        kind: 'quest_completed',
        questTitle: questConfig.title,
        xp: xpAwarded,
        student: String(userData.displayName || 'A student'),
        handle: userData.handle || null,
      });
    }

    return res.status(200).json({
      success: true,
      questId,
      allPassed,
      alreadyCompleted,
      xpAwarded,
      newTotalXp,
      newTotalSeasonXp,
      rewardAmount,
      repoUrl: grade.repoUrl,
      results: grade.results,
      newBadges,
    });
  } catch (err: any) {
    if (err instanceof GitHubRateLimitError) {
      return res.status(429).json({ success: false, error: err.message });
    }
    console.error('[quest-check] Error:', err);
    return res.status(500).json({
      success: false,
      error: 'Internal server error while checking quest. Please retry.',
    });
  }
}
