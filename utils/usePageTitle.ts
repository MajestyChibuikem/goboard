import { useEffect } from 'react';

export const SITE_TITLE = 'GoBoard | GoUni Student Showcase';

/**
 * Sets the browser tab title for the current page. Pass the page name
 * ("Leaderboard") and it becomes "Leaderboard · GoBoard"; pass nothing for the
 * plain site title. Formats match the server render in api/_lib/pageRenderers.ts.
 */
export function usePageTitle(page?: string | null): void {
  useEffect(() => {
    document.title = page ? `${page} · GoBoard` : SITE_TITLE;
  }, [page]);
}
