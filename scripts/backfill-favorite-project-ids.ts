/**
 * One-time backfill: adds `projectId` to favourites saved before favourites doubled as
 * "watching". Without it, a project can't find those watchers to notify them of updates.
 *
 * Signed-in users fix their own favourites automatically, so this only matters for people
 * who haven't been back since. Run it once after deploying the new rules and index.
 *
 * Usage (needs a Firebase service account key with Firestore access):
 *   node --experimental-strip-types scripts/backfill-favorite-project-ids.ts --key=path/to/key.json --dry-run
 *   ...then run again without --dry-run.
 * Instead of --key you can set FIREBASE_SERVICE_ACCOUNT to the key's JSON.
 *
 * Safe to run more than once: favourites that already have projectId are skipped.
 */
import { readFileSync } from 'node:fs';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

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

  const favs = await db.collectionGroup('favorites').get();
  const missing = favs.docs.filter((d) => d.data().projectId !== d.id);
  console.log(`${favs.size} favourites, ${missing.length} without projectId.`);

  if (!dryRun) {
    for (let i = 0; i < missing.length; i += 450) {
      const batch = db.batch();
      missing.slice(i, i + 450).forEach((d) => batch.update(d.ref, { projectId: d.id }));
      await batch.commit();
    }
    console.log(`Updated ${missing.length}.`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
