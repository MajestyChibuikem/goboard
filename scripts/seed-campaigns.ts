/**
 * One-time setup for the campaign editor:
 *  1. Creates campaigns/prayer_book_s1 with the Prayer Book brief (skipped if it
 *     already exists).
 *  2. Gives any older submission without a campaignId the Prayer Book's id.
 *
 * By default the campaign is created as a DRAFT: open the admin Campaigns tab, set its
 * dates, fill in the {{link to the code}} in its brief, and publish it. Once the brief
 * below has that link, you can publish straight away by passing all five dates:
 *   --open --qualifier-closes=YYYY-MM-DD --teams-lock=YYYY-MM-DD --opens=YYYY-MM-DD --closes=YYYY-MM-DD --winners=YYYY-MM-DD
 * (dates are read as midnight in Lagos time, UTC+1).
 *
 * Usage (needs a Firebase service account key with Firestore access):
 *   node --experimental-strip-types scripts/seed-campaigns.ts --key=path/to/key.json --dry-run
 *   ...then run again without --dry-run.
 * Instead of --key you can set FIREBASE_SERVICE_ACCOUNT to the key's JSON.
 * Safe to run more than once.
 */
import { readFileSync } from 'node:fs';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, Timestamp, FieldValue } from 'firebase-admin/firestore';
import { validateCampaign, type Campaign } from '../shared/campaigns.ts';

const LEGACY_ID = 'prayer_book_s1';
const dryRun = process.argv.includes('--dry-run');
const publish = process.argv.includes('--open');
const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);

function loadCredential() {
  const keyArg = arg('key');
  let raw = keyArg ? readFileSync(keyArg, 'utf8') : process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) {
    console.error('Pass --key=path/to/service-account.json (or set FIREBASE_SERVICE_ACCOUNT).');
    process.exit(1);
  }
  raw = raw.trim();
  let sa: any;
  try {
    sa = JSON.parse(raw);
  } catch {
    sa = JSON.parse(Buffer.from(raw, 'base64').toString('utf8'));
  }
  if (!sa?.client_email || !sa?.private_key || !sa?.project_id) {
    console.error('That does not look like a service account key (missing client_email, private_key or project_id).');
    process.exit(1);
  }
  return { projectId: sa.project_id, clientEmail: sa.client_email, privateKey: String(sa.private_key).replace(/\\n/g, '\n') };
}

/** "2026-12-08" -> midnight Lagos time (UTC+1) as an ISO string. */
function lagosMidnight(day: string | undefined): string {
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return '';
  return new Date(`${day}T00:00:00+01:00`).toISOString();
}

const PRAYER_BOOK: Campaign = {
  id: LEGACY_ID,
  slug: LEGACY_ID,
  season: 1,
  title: 'The GoUni Prayer Book Redesign',
  tagline: 'Make the GoUni Prayer Book web app calmer and easier to use. Compete in a team.',
  briefMarkdown: [
    '## The app: the GoUni Prayer Book',
    '',
    'Students at Godfrey Okoye University use the GoUni Prayer Book for the daily Angelus, morning and night prayers, campus Mass responses and hymns. Your challenge is to make the web app calm, readable and quick to use.',
    '',
    'You are improving the app that exists, not building a new one. Start from its code: {{link to the code}}',
    '',
    '## Places to look for problems',
    '',
    '- **Finding the right prayer:** can a student get to the 12pm Angelus in a few seconds?',
    '- **Reading:** text size, contrast, dark mode, and telling Leader and All apart.',
    '- **Search and bookmarks:** prayers, novenas, hymns and the Order of Mass.',
    '- **Poor network:** what happens in a chapel with no signal?',
    '',
    '## Your team',
    '',
    'Every team needs at least one designer and one front-end developer. Pass the qualifier on the **Your Team** tab first. Everyone who passes competes.',
    '',
    'Then invite teammates who have passed too, and they choose whether to accept. If you have no complete team when teams lock, we pair you up.',
    '',
    '## What counts as a change',
    '',
    'One change is **one user problem solved, in one pull request**. There is a limit on how many are judged, shown with the entry rules. If you make more, choose your best ones.',
    '',
    'Say in each pull request what the problem was and how you solved it, with before and after screenshots.',
    '',
    '## Off limits',
    '',
    '- Changing the wording of the prayers',
    '- Changing the backend or the data',
    '- Switching to a different framework',
    '',
    '## How to enter',
    '',
    '1. Fork the code and open your pull requests **in your own fork**.',
    '2. Put your app online so the judges can use it.',
    '3. Explain your approach in `README.md`.',
    '4. Enter with your fork, your working app, your Figma link and your pull requests.',
  ].join('\n'),
  rubric: [
    { label: 'Solves real user problems', points: 30 },
    { label: 'Design and accessibility', points: 25 },
    { label: 'Works well: code quality, speed and phones', points: 25 },
    { label: 'README and pull requests explain the changes', points: 10 },
    { label: 'Student votes', points: 10 },
  ],
  rewards: [],
  minXp: 100,
  teamMode: 'team',
  minTeamSize: 2,
  maxTeamSize: 3,
  linkLabel: 'Figma link',
  minReadmeWords: 80,
  needsAppUrl: true,
  maxChanges: 8,
  allowForks: true,
  hasQualifier: true,
  qualifierTasks: {
    everyone: [
      '**Accessibility review.** Use the GoUni Prayer Book on your phone, then on a computer with only the keyboard. Find **3 problems** that make it hard for some students to use.',
      '',
      'For each one, say where it is, who it affects and how you would fix it, with a screenshot. Write it in a document anyone with the link can open.',
      '',
      'You pass with 3 real problems and a fix for each that would work.',
    ].join('\n'),
    designer: [
      '**One Figma screen.** Redesign one screen of the prayer book at phone size. Fix at least one problem from your review.',
      '',
      'You pass if the text is easy to read, the buttons are easy to tap and the main action is clear. Set the file so anyone with the link can view it.',
    ].join('\n'),
    frontend: [
      '**One responsive page.** Build one page of the prayer book and put it online. Any framework is fine, or none.',
      '',
      'You pass if it works from a small phone to a computer without scrolling sideways, and every link and button works with the keyboard.',
    ].join('\n'),
  },
  qualifierClosesAt: lagosMidnight(arg('qualifier-closes')),
  teamsLockAt: lagosMidnight(arg('teams-lock')),
  opensAt: lagosMidnight(arg('opens')),
  closesAt: lagosMidnight(arg('closes')),
  judgingEndsAt: lagosMidnight(arg('winners')),
  status: publish ? 'open' : 'draft',
};

const ts = (iso: string) => (iso ? Timestamp.fromDate(new Date(iso)) : null);

async function main() {
  const problems = validateCampaign(PRAYER_BOOK);
  if (problems.length) {
    console.error('Cannot create the campaign:\n - ' + problems.join('\n - '));
    process.exit(1);
  }

  const credential = loadCredential();
  initializeApp({ credential: cert(credential), projectId: credential.projectId });
  const db = getFirestore();
  console.log(`Project: ${credential.projectId}${dryRun ? '  (DRY RUN: nothing will be written)' : ''}\n`);

  // ── 1. The campaign document ──
  const ref = db.collection('campaigns').doc(LEGACY_ID);
  const existing = await ref.get();
  if (existing.exists) {
    console.log(`campaigns/${LEGACY_ID} already exists (status: ${existing.data()?.status}). Leaving it alone.`);
  } else {
    const { id: _id, ...rest } = PRAYER_BOOK;
    const data = {
      ...rest,
      opensAt: ts(PRAYER_BOOK.opensAt),
      closesAt: ts(PRAYER_BOOK.closesAt),
      judgingEndsAt: ts(PRAYER_BOOK.judgingEndsAt),
      teamsLockAt: ts(PRAYER_BOOK.teamsLockAt),
      qualifierClosesAt: ts(PRAYER_BOOK.qualifierClosesAt),
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      updatedBy: 'seed-script',
    };
    if (!dryRun) await ref.set(data);
    console.log(`Created campaigns/${LEGACY_ID} as ${PRAYER_BOOK.status.toUpperCase()}.`);
    if (!publish) console.log('  Set its dates and publish it from the admin Campaigns tab.');
  }

  // ── 2. Older submissions ──
  const subs = await db.collection('campaignSubmissions').get();
  let tagged = 0;
  let batch = db.batch();
  let pending = 0;
  for (const s of subs.docs) {
    const id = s.data().campaignId;
    if (typeof id === 'string' && id) continue;
    tagged += 1;
    if (!dryRun) {
      batch.update(s.ref, { campaignId: LEGACY_ID });
      pending += 1;
      if (pending === 400) {
        await batch.commit();
        batch = db.batch();
        pending = 0;
      }
    }
  }
  if (!dryRun && pending) await batch.commit();
  console.log(`\nSubmissions: ${subs.size} total, ${tagged} given campaignId "${LEGACY_ID}".`);
  console.log(dryRun ? '\nDry run finished. Run again without --dry-run to apply.' : '\nDone.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
