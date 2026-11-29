import { lazy, ComponentType } from 'react';

/**
 * Enhanced React.lazy with automatic retry on network drops and
 * automatic hard-reload protection for stale deployment chunks.
 *
 * Catches:
 * - "Importing a module script failed." (WebKit/Safari)
 * - "Failed to fetch dynamically imported module" (Chromium)
 * - "error loading dynamically imported module" (Firefox/Vite)
 */
export function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
  retries = 2,
  interval = 1200
) {
  return lazy(() =>
    new Promise<{ default: T }>((resolve, reject) => {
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

      const attempt = (attemptsLeft: number) => {
        factory()
          .then((component) => {
            // Clear any reload flags on success
            if (typeof sessionStorage !== 'undefined') {
              sessionStorage.removeItem('goboard_chunk_reload');
            }
            resolve(component);
          })
          .catch((error) => {
            const isNetwork = isChunkOrNetworkError(error);

            // If we have retries remaining and it's a network/chunk error, back off and retry
            if (attemptsLeft > 0 && isNetwork) {
              setTimeout(() => {
                attempt(attemptsLeft - 1);
              }, interval);
              return;
            }

            // If retries failed, check if we're online — this usually means a new Vercel
            // deployment has replaced the old chunk hash with a new one.
            // Automatically reload the page ONCE to pull fresh index.html.
            if (typeof window !== 'undefined' && navigator.onLine && isNetwork) {
              const reloadKey = 'goboard_chunk_reload';
              const hasReloaded = sessionStorage.getItem(reloadKey);
              if (!hasReloaded) {
                sessionStorage.setItem(reloadKey, 'true');
                window.location.reload();
                return;
              }
            }

            // Reject so React Router's RouteErrorBoundary can display the user-friendly recovery UI
            reject(error);
          });
      };

      attempt(retries);
    })
  );
}
