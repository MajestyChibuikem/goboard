// The database library is the biggest part of the app (~120 KB compressed), so it isn't
// part of the first download: pages show first, and it loads in the background.
// startDataLoad() begins that as soon as the app starts; everything that needs the
// database waits for these promises.
import { importWithRetry } from '../utils/lazyWithRetry';

// These downloads retry, but never reload the page themselves: one that keeps failing
// would reload it over and over. A new deployment (old file names gone) is handled by
// the one reload per visit in index.tsx; after that, a failure reaches the caller, and
// the page shows its error with a way to try again.
let dbPromise: Promise<typeof import('./firestoreDb')> | null = null;
let dataPromise: Promise<typeof import('./firestore/all')> | null = null;

/** The database connection and the library functions in firestoreDb.ts. */
export function loadDb() {
  if (!dbPromise) {
    dbPromise = importWithRetry(() => import('./firestoreDb'), 2, 1200, false);
    // Forget a failure so the next call tries again.
    dbPromise.catch(() => (dbPromise = null));
  }
  return dbPromise;
}

/** The app's database functions (services/firestore/). */
export function loadData() {
  if (!dataPromise) {
    dataPromise = importWithRetry(() => import('./firestore/all'), 2, 1200, false);
    dataPromise.catch(() => (dataPromise = null));
  }
  return dataPromise;
}

/** Called once at startup, so the download begins while the first page renders. */
export function startDataLoad() {
  loadData().catch(() => {});
}
