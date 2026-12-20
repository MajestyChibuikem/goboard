import { describe, it, expect, vi, afterAll } from 'vitest';
import { createServer } from 'node:net';
import { initializeApp, deleteApp } from 'firebase/app';
import { initializeFirestore, connectFirestoreEmulator, terminate, type Firestore } from 'firebase/firestore';

// The real Firestore client, pointed at a port where nothing is listening: the
// connection fails, as it does when a visitor is offline.
const app = initializeApp({ projectId: 'demo-goboard-offline', apiKey: 'test' }, 'offline-test');
const db: Firestore = initializeFirestore(app, {});

vi.mock('../../services/firestoreDb', () => ({ db }));
vi.mock('../../services/firebase', () => ({ auth: { currentUser: null }, app }));

async function closedPort(): Promise<number> {
  return new Promise((resolve) => {
    const srv = createServer().listen(0, '127.0.0.1', () => {
      const { port } = srv.address() as { port: number };
      srv.close(() => resolve(port));
    });
  });
}

afterAll(async () => {
  await terminate(db);
  await deleteApp(app);
});

// connectFirestoreEmulator may only be called once, before the first query.
let connected = false;
async function goOffline() {
  if (connected) return;
  connected = true;
  connectFirestoreEmulator(db, '127.0.0.1', await closedPort());
  vi.spyOn(console, 'warn').mockImplementation(() => {});
}

describe('the projects listener while offline', () => {
  it('reports an empty list marked as from the cache, which the app treats as "offline"', async () => {
    await goOffline();
    const { subscribeToProjects } = await import('../../services/firestore/projects');

    const calls: Array<{ count: number; fromCache: boolean }> = [];
    const onError = vi.fn();
    const stop = subscribeToProjects(
      (projects, { fromCache }) => calls.push({ count: projects.length, fromCache }),
      'approved',
      false,
      undefined,
      onError
    );

    // Firestore gives up on the connection and answers from its (empty) cache.
    await vi.waitFor(() => expect(calls.length).toBeGreaterThan(0), { timeout: 15000, interval: 100 });
    stop();

    // Without the fromCache flag this is indistinguishable from "there are no projects".
    expect(calls[0]).toEqual({ count: 0, fromCache: true });
    expect(onError).not.toHaveBeenCalled();
  }, 20000);
});

describe('the admin queue and notification listeners while offline', () => {
  it('the pending-projects listener reports an empty cached list, not "all caught up"', async () => {
    await goOffline();
    const { subscribeToPendingProjects } = await import('../../services/firestore/admin');

    const calls: Array<{ count: number; fromCache: boolean }> = [];
    const onError = vi.fn();
    const stop = subscribeToPendingProjects(
      (projects, { fromCache }) => calls.push({ count: projects.length, fromCache }),
      onError
    );
    await vi.waitFor(() => expect(calls.length).toBeGreaterThan(0), { timeout: 15000, interval: 100 });
    stop();

    expect(calls[0]).toEqual({ count: 0, fromCache: true });
    expect(onError).not.toHaveBeenCalled();
  }, 20000);

  it('the notifications listener reports an empty cached list, not "no notifications"', async () => {
    await goOffline();
    const { subscribeToUserNotifications } = await import('../../services/firestore/notifications');

    const calls: Array<{ count: number; fromCache: boolean }> = [];
    const onError = vi.fn();
    const stop = subscribeToUserNotifications(
      'some-user',
      (notifications, { fromCache }) => calls.push({ count: notifications.length, fromCache }),
      onError
    );
    await vi.waitFor(() => expect(calls.length).toBeGreaterThan(0), { timeout: 15000, interval: 100 });
    stop();

    expect(calls[0]).toEqual({ count: 0, fromCache: true });
    expect(onError).not.toHaveBeenCalled();
  }, 20000);
});
