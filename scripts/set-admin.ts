/**
 * Makes a user an admin, or removes admin, by setting the `admin: true` custom claim
 * on their login and `isAdmin` on users/{uid} together, so the two never disagree.
 *
 * The server (api/_lib/admin.ts isAdminCaller) and the Firestore rules (isAdmin())
 * accept the claim without reading the database, and fall back to isAdmin.
 *
 * Usage (needs a Firebase service account key):
 *   node --experimental-strip-types scripts/set-admin.ts --key=path/to/key.json <uid or email>
 *   node --experimental-strip-types scripts/set-admin.ts --key=path/to/key.json <uid or email> --remove
 *   node --experimental-strip-types scripts/set-admin.ts --key=path/to/key.json --list
 * Instead of --key you can set FIREBASE_SERVICE_ACCOUNT to the key's JSON.
 *
 * The change reaches the person's login token the next time it refreshes (within an
 * hour) or when they sign out and back in. Until then, removing admin still leaves
 * the old token working for up to an hour.
 */
import { readFileSync } from 'node:fs';
import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const args = process.argv.slice(2);
const remove = args.includes('--remove');
const list = args.includes('--list');
const target = args.find((a) => !a.startsWith('--'));

function loadCredential() {
  const keyArg = args.find((a) => a.startsWith('--key='));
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

const credential = loadCredential();
const app = initializeApp({ credential: cert(credential), projectId: credential.projectId });
const auth = getAuth(app);
const db = getFirestore(app);

async function listAdmins() {
  const fromDocs = await db.collection('users').where('isAdmin', '==', true).get();
  console.log(`isAdmin on their user document (${fromDocs.size}):`);
  for (const d of fromDocs.docs) {
    const user = await auth.getUser(d.id).catch(() => null);
    const claim = user?.customClaims?.admin === true ? 'has claim' : 'NO CLAIM yet';
    console.log(`  ${d.id}  ${d.data().displayName || ''}  ${user?.email || ''}  (${claim})`);
  }
}

async function main() {
  console.log(`Project: ${credential.projectId}`);
  if (list) return listAdmins();
  if (!target) {
    console.error('Give a uid or email, e.g. scripts/set-admin.ts --key=key.json student@example.com');
    process.exit(1);
  }

  const user = target.includes('@') ? await auth.getUserByEmail(target) : await auth.getUser(target);
  const claims = { ...(user.customClaims || {}) };
  if (remove) delete claims.admin;
  else claims.admin = true;

  await auth.setCustomUserClaims(user.uid, claims);
  await db.collection('users').doc(user.uid).set({ isAdmin: !remove }, { merge: true });

  console.log(`${remove ? 'Removed admin from' : 'Made admin:'} ${user.displayName || ''} <${user.email || 'no email'}> (${user.uid})`);
  console.log('It takes effect when their login token refreshes (within an hour) or after they sign in again.');
}

main().catch((err) => {
  console.error(err?.message || err);
  process.exit(1);
});
