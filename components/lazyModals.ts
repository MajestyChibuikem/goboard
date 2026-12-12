// Windows that only open on a click. They load on first use instead of with the
// first page, and the app fetches them while the browser is idle so they still
// open straight away. Render each inside <Suspense fallback={null}>.
import { lazy } from 'react';
import { importWithRetry } from '../utils/lazyWithRetry';

const loaders = {
  submit: () => import('./SubmitProjectModal').then((m) => ({ default: m.SubmitProjectModal })),
  auth: () => import('./AuthModal').then((m) => ({ default: m.AuthModal })),
  campaignHub: () => import('./CampaignHubModal').then((m) => ({ default: m.CampaignHubModal })),
};

type Key = keyof typeof loaders;
type Loaded<K extends Key> = Awaited<ReturnType<(typeof loaders)[K]>>;
const cache = new Map<Key, Promise<unknown>>();

function load<K extends Key>(key: K, background = false): Promise<Loaded<K>> {
  let p = cache.get(key) as Promise<Loaded<K>> | undefined;
  if (!p) {
    // A background fetch never reloads the page; opening the window may (new deployment).
    const factory = loaders[key] as () => Promise<Loaded<K>>;
    p = background ? importWithRetry(factory, 0, 0, false) : importWithRetry(factory);
    // Forget failures so the next try starts again.
    p.catch(() => cache.delete(key));
    cache.set(key, p);
  }
  return p as Promise<Loaded<K>>;
}

export const SubmitProjectModal = lazy(() => load('submit'));
export const AuthModal = lazy(() => load('auth'));
export const CampaignHubModal = lazy(() => load('campaignHub'));

/** Fetch the windows in the background; errors are ignored (opening one retries). */
export function preloadModals() {
  for (const key of Object.keys(loaders) as Key[]) load(key, true).catch(() => {});
}
