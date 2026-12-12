import {
  sanitizeTrackBody,
  lagosDayHour,
  dailyIncrements,
  MAX_EVENTS_PER_SESSION,
} from '../shared/telemetry.js';

// POST { sid, events: [{ t: 'view', path } | { t: 'time', path, ms }], errors?: [{ area, code }] }
// GoBoard's own visit counter. Adds to analyticsDaily/{YYYY-MM-DD} and keeps a small
// per-tab counter (analyticsSessions/{day}_{sid}) only to count unique sessions and to
// cap each tab at MAX_EVENTS_PER_SESSION events. No IPs, user agents or raw events are
// stored. Always answers 204 so the browser never retries or shows errors.

const SESSION_TTL_MS = 2 * 24 * 60 * 60 * 1000;

export default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const parsed = sanitizeTrackBody(req.body);
  if (!parsed) return res.status(204).end();

  // Failed loads and saves in the app: logged only, never stored
  for (const e of parsed.errors) console.warn(`[client-error] ${e.area}: ${e.code}`);
  if (parsed.events.length === 0) return res.status(204).end();

  try {
    const [{ getAdminDb, hasServiceAccountCredentials }, { FieldValue, Timestamp }] = await Promise.all([
      import('./_lib/admin.js'),
      import('firebase-admin/firestore'),
    ]);
    if (!hasServiceAccountCredentials()) return res.status(204).end();

    const db = getAdminDb();
    const now = Date.now();
    const { day, hour } = lagosDayHour(now);
    const sessionRef = db.collection('analyticsSessions').doc(`${day}_${parsed.sid}`);
    const dailyRef = db.collection('analyticsDaily').doc(day);

    await db.runTransaction(async (tx: any) => {
      const snap = await tx.get(sessionRef);
      const used = snap.exists ? Number(snap.data()?.count) || 0 : 0;
      const room = MAX_EVENTS_PER_SESSION - used;
      if (room <= 0) return;
      const events = parsed.events.slice(0, room);

      const inc = dailyIncrements(events, !snap.exists, hour);
      const incMap = (m: Record<string, number>) =>
        Object.fromEntries(Object.entries(m).map(([k, v]) => [k, FieldValue.increment(v)]));

      tx.set(
        sessionRef,
        { count: used + events.length, expireAt: Timestamp.fromMillis(now + SESSION_TTL_MS) },
        { merge: true }
      );
      tx.set(
        dailyRef,
        {
          day,
          visits: FieldValue.increment(inc.visits),
          uniqueSessions: FieldValue.increment(inc.uniqueSessions),
          totalDurationMs: FieldValue.increment(inc.totalDurationMs),
          durationSamples: FieldValue.increment(inc.durationSamples),
          byHour: incMap(inc.byHour),
          byPath: incMap(inc.byPath),
        },
        { merge: true }
      );
    });
  } catch (err: any) {
    console.error('[track] failed:', err?.message || err);
  }
  return res.status(204).end();
}
