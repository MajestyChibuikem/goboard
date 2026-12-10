// Tracks whether the user has moved between pages inside the app since this page load.
// react-router reports the very first location of a page load as a "POP", the same as a
// Back/Forward press, so pages that restore scroll on POP use this to tell them apart.

let locationChanges = 0;

/** Called by the app shell whenever the location changes after the first render. */
export function noteInAppNavigation(): void {
  locationChanges++;
}

/**
 * True when this POP is the page load itself from a fresh visit (typed URL, link from
 * elsewhere), rather than Back/Forward or a reload, where restoring scroll is expected.
 */
export function isFreshPageLoad(): boolean {
  if (locationChanges > 0) return false;
  const entry = performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined;
  return !entry || entry.type === 'navigate';
}

// react-router's <ScrollRestoration> stores the first entry of every page load under the
// key "default", so a fresh visit would scroll to wherever the previous visit's first page
// was left. Forget that one entry when a fresh visit starts (runs once, before the router
// mounts). Back/Forward and reloads keep it.
if (typeof window !== 'undefined' && isFreshPageLoad()) {
  try {
    const KEY = 'react-router-scroll-positions';
    const positions = JSON.parse(sessionStorage.getItem(KEY) || '{}');
    if (positions && typeof positions === 'object' && 'default' in positions) {
      delete positions.default;
      sessionStorage.setItem(KEY, JSON.stringify(positions));
    }
  } catch {
    // Storage unavailable or malformed: nothing to clear.
  }
}
