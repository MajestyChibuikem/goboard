/**
 * One-time cleanup for leaderboards:
 *  1. Rewrites free-text academic levels ("100L", "Year 2") to the canonical values
 *     ("100 Level"...). Values it can't recognise are listed so you can fix them by hand.
 *  2. Picks each level's Pioneer (first student to reach PIONEER_XP) from XP history,
 *     so existing students aren't beaten by whoever signs in first after deploy.
 *
 * Other badges are awarded automatically the next time each student signs in.
 *
 * Usage (needs a Firebase service account key with Firestore access):
 *   node --experimental-strip-types scripts/normalize-levels.ts --key=path/to/key.json --dry-run
 *   ...then run again without --dry-run.
 * Instead of --key you can set FIREBASE_SERVICE_ACCOUNT to the key's JSON.
 * Safe to run more than once.
 */
import { readFileSync } from 'node:fs';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { normalizeAcademicLevel, ACADEMIC_LEVELS } from '../shared/profileOptions.ts';
import { PIONEER_XP, levelKey, pickPioneer } from '../shared/badges.ts';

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
  return { projectId: sa.project_id, clientEmail: sa.client_email, privateKey: String(sa.private_key).replace(/\\n/g, '\n') };
}

const toMs = (v: any): number => (v?.toMillis ? v.toMillis() : typeof v === 'string' ? Date.parse(v) || 0 : 0);

async function main() {
  const credential = loadCredential();
  initializeApp({ credential: cert(credential), projectId: credential.projectId });
  const db = getFirestore();
  console.log(`Project: ${credential.projectId}${dryRun ? '  (DRY RUN: nothing will be written)' : ''}\n`);

  // ── 1. Levels ──
  const usersSnap = await db.collection('users').get();
  const levelOf = new Map<string, string>();
  const unknown: string[] = [];
  let fixed = 0;
  for (const u of usersSnap.docs) {
    const raw = u.data().academicLevel;
    if (raw == null || raw === '') continue;
    const normalized = normalizeAcademicLevel(raw);
    if (!normalized) {
      unknown.push(`  ? ${u.id}  ${u.data().displayName || ''}  "${raw}"`);
      continue;
    }
    levelOf.set(u.id, normalized);
    if (normalized !== raw) {
      fixed++;
      console.log(`  ${u.id}  "${raw}" -> "${normalized}"`);
      if (!dryRun) await u.ref.update({ academicLevel: normalized });
    }
  }
  console.log(`\nLevels: ${fixed} fixed.`);
  if (unknown.length) console.log(`Could not recognise ${unknown.length} (left unchanged):\n${unknown.join('\n')}`);

  // ── 2. Pioneers ──
  console.log(`\nPioneers (first to ${PIONEER_XP} XP per level):`);
  for (const level of ACADEMIC_LEVELS) {
    const ref = db.collection('pioneers').doc(levelKey(level));
    const existing = await ref.get();
    if (existing.exists) {
      console.log(`  ${level}: already ${existing.data()?.uid}`);
      continue;
    }
    const inLevel = usersSnap.docs.filter((u) => levelOf.get(u.id) === level && (Number(u.data().xp) || 0) >= PIONEER_XP);
    if (inLevel.length === 0) {
      console.log(`  ${level}: nobody yet`);
      continue;
    }
    const candidates = await Promise.all(
      inLevel.map(async (u) => {
        const ledger = await db.collection('xpLedger').where('userId', '==', u.id).get();
        return {
          uid: u.id,
          xp: Number(u.data().xp) || 0,
          joinedAtMs: toMs(u.data().joinedAt) || Number.MAX_SAFE_INTEGER,
          entries: ledger.docs.map((d) => ({ amount: Number(d.data().amount) || 0, atMs: toMs(d.data().createdAt) })),
        };
      })
    );
    const winner = pickPioneer(candidates);
    if (!winner) continue;
    const winnerDoc = usersSnap.docs.find((u) => u.id === winner)!;
    console.log(`  ${level}: ${winner} (${winnerDoc.data().displayName || 'no name'})`);
    if (dryRun) continue;

    await db.runTransaction(async (tx) => {
      const [p, userSnap] = await Promise.all([tx.get(ref), tx.get(winnerDoc.ref)]);
      if (p.exists) return;
      const badges = Array.isArray(userSnap.data()?.badges) ? userSnap.data()!.badges : [];
      const now = new Date().toISOString();
      tx.create(ref, { uid: winner, level, xp: Number(userSnap.data()?.xp) || 0, awardedAt: now, backfilled: true });
      if (!badges.some((b: any) => b.id === 'pioneer')) {
        tx.update(winnerDoc.ref, { badges: [...badges, { id: 'pioneer', awardedAt: now, note: level }] });
      }
    });
  }
  console.log('\nDone.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
