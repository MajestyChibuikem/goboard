import { computePlatformStats, type PlatformStats } from '../shared/platformStats.js';

// Public, aggregate-only platform numbers for /stats. Anonymous visitors can't run the
// underlying queries (the rules hide users' and unapproved projects' data), so the
// server computes the totals and returns counts only, never individual records.
//
// Cached for 5 minutes at Vercel's edge and in the warm function instance.

const CACHE_MS = 5 * 60 * 1000;
let memo: { at: number; stats: PlatformStats } | null = null;

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');

  if (memo && Date.now() - memo.at < CACHE_MS) {
    return res.status(200).json(memo.stats);
  }

  try {
    const adminMod = await import('./_lib/admin.js');
    if (!adminMod.hasServiceAccountCredentials()) {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(503).json({ error: 'Stats are temporarily unavailable.' });
    }
    const db = adminMod.getAdminDb();

    const [usersSnap, totalProjects, approvedProjects, totalVotes] = await Promise.all([
      // Only the fields the aggregate needs.
      db
        .collection('users')
        .select('verificationStatus', 'onboardingCompletedAt', 'githubProfile.username', 'completedQuests', 'department')
        .get(),
      db.collection('projects').count().get(),
      db.collection('projects').where('approvalStatus', '==', 'approved').count().get(),
      db.collection('votes').count().get(),
    ]);

    const users = usersSnap.docs.map((d: any) => {
      const data = d.data();
      return {
        ...data,
        // select() returns a partial object; treat any username as "connected".
        githubProfile: data.githubProfile?.username ? true : null,
      };
    });

    const stats = computePlatformStats(
      users,
      { total: totalProjects.data().count, approved: approvedProjects.data().count },
      totalVotes.data().count
    );
    memo = { at: Date.now(), stats };
    return res.status(200).json(stats);
  } catch (err: any) {
    console.error('[stats] failed:', err?.message || err);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(500).json({ error: 'Could not compute stats.' });
  }
}
