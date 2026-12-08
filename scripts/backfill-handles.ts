/**
 * One-time backfill: gives every user without a profile handle one based on their
 * display name (chinaza_okafor, chinaza_okafor2, ...), so /u/<handle> links work for
 * everyone right away.
 *
 * Backfilled handles are NOT locked: each user can swap theirs once for one they
 * prefer (in onboarding or on their profile). After that it's permanent.
 *
 * Usage (needs a Firebase service account key with Firestore access):
 *   node --experimental-strip-types scripts/backfill-handles.ts --key=path/to/key.json --dry-run
 *   ...then run again without --dry-run.
 * Instead of --key you can set FIREBASE_SERVICE_ACCOUNT to the key's JSON.
 *
 * Safe to run more than once: users who already have a handle are skipped.
 */
import { readFileSync } from 'node:fs';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { suggestHandle, handleCandidates } from '../shared/handles.ts';

const dryRun = process.argv.includes('--dry-run');

function loadCredential() {
  const keyArg = process.argv.find((a) => a.startsWith('--key='));
  let raw = keyArg ? readFileSync(keyArg.slice('--key='.length), 'utf8') : process.env.FIREBASE_SERVICE_ACCOUNT;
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
  return {
    projectId: sa.project_id,
    clientEmail: sa.client_email,
    privateKey: String(sa.private_key).replace(/\\n/g, '\n'),
  };
}

async function main() {
  const credential = loadCredential();
  initializeApp({ credential: cert(credential), projectId: credential.projectId });
  const db = getFirestore();

  console.log(`Project: ${credential.projectId}${dryRun ? '  (DRY RUN: nothing will be written)' : ''}`);

  const [usersSnap, handlesSnap] = await Promise.all([
    db.collection('users').get(),
    db.collection('handles').get(),
  ]);
  const taken = new Set(handlesSnap.docs.map((d) => d.id));

  // Oldest accounts first, so early members get the plain version of their name.
  const users = usersSnap.docs
    .filter((d) => !d.data().handle)
    .sort((a, b) => {
      const ta = a.data().joinedAt?.toMillis?.() ?? 0;
      const tb = b.data().joinedAt?.toMillis?.() ?? 0;
      return ta - tb;
    });

  let assigned = 0;
  for (const userDoc of users) {
    const data = userDoc.data();
    const base = suggestHandle(data.displayName || '', 'student');
    const handle = handleCandidates(base, 500).find((h) => !taken.has(h));
    if (!handle) {
      console.warn(`  ! no free handle for ${userDoc.id} (${data.displayName})`);
      continue;
    }
    taken.add(handle);
    assigned++;
    console.log(`  ${userDoc.id}  ${data.displayName || '(no name)'}  ->  @${handle}`);
    if (dryRun) continue;

    const batch = db.batch();
    batch.create(db.collection('handles').doc(handle), {
      uid: userDoc.id,
      claimedAt: FieldValue.serverTimestamp(),
      backfilled: true,
    });
    batch.update(userDoc.ref, { handle, handleLocked: false });
    await batch.commit();
  }

  console.log(`\nDone. ${assigned} handle(s) ${dryRun ? 'would be' : ''} assigned; ${usersSnap.size - users.length} user(s) already had one.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
