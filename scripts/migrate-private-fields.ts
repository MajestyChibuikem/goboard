/**
 * One-time migration: moves private fields off the public users/{uid} documents
 * into users/{uid}/private/details (readable only by the owner and admins).
 *
 * Fields moved: email, bankDetails, studentIdCardUrl, verificationRejectionReason
 *
 * Usage (needs a Firebase service account key with Firestore access):
 *   node --experimental-strip-types scripts/migrate-private-fields.ts --key=path/to/key.json --dry-run
 *   ...then run again without --dry-run.
 * Instead of --key you can set FIREBASE_SERVICE_ACCOUNT to the key's JSON.
 *
 * Safe to run more than once: existing private values are kept unless the public
 * document still holds a newer non-empty value, and public fields are only deleted
 * after the private copy is written.
 */
import { readFileSync } from 'node:fs';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

const PRIVATE_FIELDS = ['email', 'bankDetails', 'studentIdCardUrl', 'verificationRejectionReason'] as const;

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

  const usersSnap = await db.collection('users').get();
  let moved = 0;
  let skipped = 0;

  for (const userDoc of usersSnap.docs) {
    const data = userDoc.data();
    const present = PRIVATE_FIELDS.filter((f) => f in data);
    if (present.length === 0) {
      skipped++;
      continue;
    }

    const privateRef = userDoc.ref.collection('private').doc('details');
    const existing = (await privateRef.get()).data() || {};

    const privateUpdate: Record<string, unknown> = {};
    for (const field of present) {
      const value = data[field];
      const isEmpty = value === null || value === undefined || value === '';
      if (!isEmpty || !(field in existing)) {
        privateUpdate[field] = value ?? null;
      }
    }

    const publicDeletes: Record<string, unknown> = {};
    for (const field of present) publicDeletes[field] = FieldValue.delete();

    console.log(
      `${userDoc.id}: move [${Object.keys(privateUpdate).join(', ') || 'nothing new'}], ` +
        `remove public [${present.join(', ')}]`
    );

    if (!dryRun) {
      const batch = db.batch();
      if (Object.keys(privateUpdate).length > 0) {
        batch.set(privateRef, privateUpdate, { merge: true });
      }
      batch.update(userDoc.ref, publicDeletes);
      await batch.commit();
    }
    moved++;
  }

  console.log(`\nDone. ${moved} user(s) ${dryRun ? 'would be' : 'were'} migrated, ${skipped} already clean.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
