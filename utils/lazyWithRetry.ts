import { lazy, ComponentType } from 'react';

const isChunkOrNetworkError = (error: any): boolean => {
  if (!error) return false;
  const msg = String(error?.message || error || '').toLowerCase();
  return (
    (typeof navigator !== 'undefined' && !navigator.onLine) ||
    msg.includes('module script') ||
    msg.includes('dynamically imported module') ||
    msg.includes('failed to fetch') ||
    msg.includes('network') ||
    msg.includes('offline')
  );
};

/**
 * Runs a dynamic import with retries on network drops and a one-time hard reload
 * for stale deployment chunks (a new Vercel deploy replaces the old chunk hashes).
 *
 * Catches:
 * - "Importing a module script failed." (WebKit/Safari)
 * - "Failed to fetch dynamically imported module" (Chromium)
 * - "error loading dynamically imported module" (Firefox/Vite)
 */
export function importWithRetry<T>(
  factory: () => Promise<T>,
  retries = 2,
  interval = 1200,
  reloadOnStale = true,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const attempt = (attemptsLeft: number) => {
      factory()
        .then((mod) => {
          // When a file fails, the 'vite:preloadError' handler in index.tsx stops Vite
          // from throwing, and the import then resolves to nothing. Treat that as the
          // failed download it is.
          if (mod === undefined) throw new Error('Failed to fetch dynamically imported module');
          return mod;
        })
        .then((mod) => {
          if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem('goboard_chunk_reload');
          resolve(mod);
        })
        .catch((error) => {
          const isNetwork = isChunkOrNetworkError(error);
          if (attemptsLeft > 0 && isNetwork) {
            setTimeout(() => attempt(attemptsLeft - 1), interval);
            return;
          }
          // Online but still failing: almost always a new deployment. Reload ONCE to
          // pull a fresh index.html.
          if (reloadOnStale && typeof window !== 'undefined' && navigator.onLine && isNetwork) {
            const reloadKey = 'goboard_chunk_reload';
            if (!sessionStorage.getItem(reloadKey)) {
              sessionStorage.setItem(reloadKey, 'true');
              window.location.reload();
              return;
            }
          }
          // Let the route's error boundary show the recovery UI.
          reject(error);
        });
    };
    attempt(retries);
  });
}

/** React.lazy with importWithRetry. */
export function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
  retries = 2,
  interval = 1200
) {
  return lazy(() => importWithRetry(factory, retries, interval));
}
