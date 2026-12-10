// Code-split pages. The router loads these before showing a route (so the old page
// stays put with a progress bar, and the latest click wins), and the app preloads the
// likely next pages while idle so clicks feel instant.
import type { ComponentType } from 'react';
import { importWithRetry } from './utils/lazyWithRetry';

const factories = {
  landing: () => import('./pages/LandingPage'),
  home: () => import('./pages/HomePage'),
  profile: () => import('./pages/ProfilePage'),
  admin: () => import('./pages/AdminPage'),
  project: () => import('./pages/ProjectPage'),
  litClub: () => import('./pages/LitClubPage'),
  writing: () => import('./pages/WritingPage'),
  litClubSoon: () => import('./pages/LitClubComingSoonPage'),
  welcome: () => import('./pages/WelcomePage'),
  docs: () => import('./pages/DocsPage'),
  stats: () => import('./pages/StatsPage'),
  publicProfile: () => import('./pages/PublicProfilePage'),
  leaderboard: () => import('./pages/LeaderboardPage'),
} satisfies Record<string, () => Promise<{ default: ComponentType<any> }>>;

export type PageKey = keyof typeof factories;

const cache = new Map<PageKey, Promise<{ default: ComponentType<any> }>>();

function load(key: PageKey, background = false) {
  let p = cache.get(key);
  if (!p) {
    // A background preload never reloads the page; a real navigation may.
    p = background ? importWithRetry(factories[key], 0, 0, false) : importWithRetry(factories[key]);
    // Forget failures so the next click tries again instead of failing forever.
    p.catch(() => cache.delete(key));
    cache.set(key, p);
  }
  return p;
}

/** For a route's `lazy` property. */
export const lazyPage = (key: PageKey) => async () => ({ Component: (await load(key)).default });

/** Fetch pages in the background; errors are ignored (the real navigation retries). */
export function preloadPages(...keys: PageKey[]) {
  for (const key of keys) load(key, true).catch(() => {});
}
