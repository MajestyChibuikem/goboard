import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

// Vercel's runtime refuses require() of ESM. `firebase-admin/auth` pulls in jwks-rsa,
// which require()s the ESM-only `jose`, and crashed every /api function that loaded it.
// `--no-experimental-require-module` reproduces that runtime locally.

function listTsFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return listTsFiles(full);
    return full.endsWith('.ts') ? [full] : [];
  });
}

function loadsWithoutRequireEsm(specifier: string): boolean {
  try {
    execFileSync(
      process.execPath,
      ['--no-experimental-require-module', '--no-warnings', '-e', `import(${JSON.stringify(specifier)}).then(()=>{},()=>process.exit(1))`],
      { stdio: 'pipe' }
    );
    return true;
  } catch {
    return false;
  }
}

describe('serverless API imports', () => {
  it('never imports firebase-admin/auth (it crashes on Vercel)', () => {
    const offenders = listTsFiles('api').filter((file) =>
      /from\s+['"]firebase-admin\/auth['"]|import\(\s*['"]firebase-admin\/auth['"]\s*\)/.test(
        readFileSync(file, 'utf8')
      )
    );
    expect(offenders).toEqual([]);
  });

  it('only uses firebase-admin modules that load without require(esm)', () => {
    const used = new Set<string>();
    for (const file of listTsFiles('api')) {
      for (const m of readFileSync(file, 'utf8').matchAll(/['"](firebase-admin\/[a-z-]+)['"]/g)) {
        used.add(m[1]);
      }
    }
    expect(used.size).toBeGreaterThan(0);
    for (const specifier of used) {
      expect(loadsWithoutRequireEsm(specifier), `${specifier} must load on Vercel`).toBe(true);
    }
  });

  it('the guard itself detects the broken module', () => {
    expect(loadsWithoutRequireEsm('firebase-admin/auth')).toBe(false);
  });
});
