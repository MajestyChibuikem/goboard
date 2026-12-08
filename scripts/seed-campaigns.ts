/**
 * One-time setup for the campaign editor:
 *  1. Creates campaigns/prayer_book_s1 from the Prayer Book brief that used to be
 *     hard-coded in the Campaign Hub (skipped if it already exists).
 *  2. Gives any older submission without a campaignId the Prayer Book's id.
 *
 * By default the campaign is created as a DRAFT: open the admin Campaigns tab, set its
 * dates, and publish it. To publish straight away, pass all three dates:
 *   --open --opens=2026-12-08 --closes=2026-12-29 --winners=2027-01-05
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
  tagline: 'Reimagine the GoUni Prayer Book as a calm, distraction-free mobile app. Compete solo or as a duo.',
  briefMarkdown: [
    '## Target app: the GoUni Prayer Book',
    '',
    'Every student at Godfrey Okoye University uses the GoUni Prayer Book for the daily Angelus, morning and night prayers, campus Mass responses and hymns. Your challenge is to redesign it into a calm, legible, offline-first mobile experience that students genuinely love opening every day.',
    '',
    '## Required screens (at least 4)',
    '',
    '1. **Smart home / daily routine:** a quick-launch card based on the time of day (Morning Prayer, 12pm Angelus, Night Prayer).',
    '2. **Distraction-free prayer reader:** high-contrast type, font-size controls, a dark mode, and response highlighting (Leader vs. All).',
    '3. **Instant search and bookmarks:** fast filtering across prayers, novenas, hymns and the Order of Mass.',
    '4. **Campus chapel and audio mode:** an optional liturgical calendar or audio accompaniment view.',
    '',
    '## How to enter',
    '',
    'Create a public GitHub repository with your written pitch (at least 80 words in `README.md`) and a link to your Figma prototype. Put your mockups, before/after comparisons and design rationale in the README or Figma; nothing needs uploading to GoBoard.',
    '',
    'Whether your repo holds only the pitch or real frontend code, every entry is judged on the rubric below. There is no bonus for code.',
  ].join('\n'),
  rubric: [
    { label: 'UX problem solving and navigation', points: 35 },
    { label: 'Visual craft, typography and accessibility', points: 25 },
    { label: 'Figma prototype and README pitch clarity', points: 20 },
    { label: 'Verified student community votes', points: 20 },
  ],
  rewards: [],
  minXp: 100,
  teamMode: 'solo_or_duo',
  linkLabel: 'Figma or Google Drive link',
  minReadmeWords: 80,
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
