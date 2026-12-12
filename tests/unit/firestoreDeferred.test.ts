import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

// services/firestoreService.ts stands in for the data code until it has loaded in the
// background (services/dataLoader.ts). These tests use a fake data module.
const fake = {
  getProjectById: vi.fn(async (id: string) => ({ id })),
  subscribeToUserVotes: vi.fn((_uid: string, _cb: (v: Set<string>) => void) => fake.stopVotes),
  subscribeToProjects: vi.fn((..._args: unknown[]) => fake.stopProjects),
  stopVotes: vi.fn(),
  stopProjects: vi.fn(),
};
let loadResult: () => Promise<unknown> = async () => fake;
vi.mock('../../services/dataLoader', () => ({ loadData: () => loadResult() }));

const service = () => import('../../services/firestoreService');
const settle = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  vi.clearAllMocks();
  loadResult = async () => fake;
});

describe('firestoreService before and after the data code loads', () => {
  it('a function that returns a promise waits for the code, then runs with the same arguments', async () => {
    const { getProjectById } = await service();
    await expect(getProjectById('p1')).resolves.toEqual({ id: 'p1' });
    expect(fake.getProjectById).toHaveBeenCalledWith('p1');
  });

  it('a listener starts once the code has loaded, and its stop function stops it', async () => {
    const { subscribeToUserVotes } = await service();
    const cb = vi.fn();
    const stop = subscribeToUserVotes('u1', cb);
    await settle();
    expect(fake.subscribeToUserVotes).toHaveBeenCalledWith('u1', cb);
    stop();
    expect(fake.stopVotes).toHaveBeenCalledTimes(1);
  });

  it('a listener stopped before the code arrives never starts', async () => {
    let release!: () => void;
    loadResult = () => new Promise((r) => (release = () => r(fake)));
    const { subscribeToUserVotes } = await service();
    const stop = subscribeToUserVotes('u1', vi.fn());
    stop();
    release();
    await settle();
    expect(fake.subscribeToUserVotes).not.toHaveBeenCalled();
  });

  it("if the code can't load, the projects listener's error callback is told", async () => {
    const failure = new Error('Failed to fetch dynamically imported module');
    loadResult = async () => {
      throw failure;
    };
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { subscribeToProjects } = await service();
    const onError = vi.fn();
    subscribeToProjects(vi.fn(), 'approved', false, undefined, onError);
    await settle();
    expect(onError).toHaveBeenCalledWith(failure);
  });

  it('the plain helpers and default settings are available without loading anything', async () => {
    loadResult = async () => {
      throw new Error('should not load');
    };
    const { DEFAULT_CAMPAIGN_CONFIG, projectFromData, parseMentions } = await service();
    expect(DEFAULT_CAMPAIGN_CONFIG.seasonNumber).toBe(1);
    expect(projectFromData('p1', { title: 'T' }).id).toBe('p1');
    expect(parseMentions('hi @Ada')).toEqual(['Ada']);
  });
});

// Importing the database library directly from code that loads with the first page
// would put it back in the first download. Only the background-loaded files may.
describe('the database library stays out of the first download', () => {
  const root = join(__dirname, '../..');
  const allowed = (path: string) =>
    path.startsWith('services/firestore/') || path === 'services/firestoreDb.ts';

  function sourceFiles(dir: string, out: string[] = []): string[] {
    for (const name of readdirSync(join(root, dir))) {
      if (['node_modules', 'dist', 'tests', 'api', 'scripts', '.git', '.claude'].includes(name)) continue;
      const rel = dir ? `${dir}/${name}` : name;
      if (statSync(join(root, rel)).isDirectory()) sourceFiles(rel, out);
      else if (/\.(ts|tsx)$/.test(name) && !name.endsWith('.d.ts')) out.push(rel);
    }
    return out;
  }

  it('only services/firestore/ and services/firestoreDb.ts import it', () => {
    const offenders = sourceFiles('').filter((path) => {
      if (allowed(path)) return false;
      const src = readFileSync(join(root, path), 'utf8');
      // `import type` is fine: types disappear from the built code.
      return /^import\s+(?!type\b)[^;]*from\s+'firebase\/firestore'/m.test(src);
    });
    expect(offenders).toEqual([]);
  });

  it('only those files import the data code or the connection directly', () => {
    const offenders = sourceFiles('').filter((path) => {
      if (allowed(path) || path === 'services/firestoreService.ts' || path === 'services/dataLoader.ts') return false;
      const src = readFileSync(join(root, path), 'utf8');
      return /^import\s+(?!type\b)[^;]*from\s+'[./]*(services\/)?(firestore\/[\w]+|firestoreDb)'/m.test(src);
    });
    expect(offenders).toEqual([]);
  });
});

describe('importWithRetry', () => {
  it('treats an import that resolves to nothing as a failed download', async () => {
    // What happens when index.tsx's 'vite:preloadError' handler stops Vite from throwing.
    const { importWithRetry } = await import('../../utils/lazyWithRetry');
    await expect(importWithRetry(async () => undefined, 0, 0, false)).rejects.toThrow(
      'Failed to fetch dynamically imported module'
    );
  });
});
