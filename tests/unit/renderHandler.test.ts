import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import handler from '../../api/render';

// Exercises the real endpoint against the built app shell (run `npm run build` first;
// CI builds before testing). With no admin credentials it must still serve the app.

function mockRes() {
  const res: any = { headers: {} as Record<string, string>, statusCode: 0, body: '' };
  res.setHeader = (k: string, v: string) => ((res.headers[k.toLowerCase()] = v), res);
  res.status = (c: number) => ((res.statusCode = c), res);
  res.send = (b: string) => ((res.body = b), res);
  res.redirect = (c: number, url: string) => ((res.statusCode = c), (res.headers.location = url), res);
  return res;
}

describe.skipIf(!existsSync('dist/index.html'))('api/render', () => {
  it('serves the working app shell (noindex) when data is unavailable', async () => {
    const saved = { ...process.env };
    delete process.env.FIREBASE_SERVICE_ACCOUNT;
    delete process.env.FIREBASE_PRIVATE_KEY;
    try {
      const res = mockRes();
      await handler(
        { method: 'GET', headers: { host: 'goboard.test', 'x-forwarded-proto': 'https' }, query: { kind: 'profile', id: 'ada' } },
        res
      );
      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toContain('text/html');
      expect(res.body).toMatch(/<script type="module"[^>]*src="\/assets\//);
      expect(res.body).toContain('<link rel="canonical" href="https://goboard.test/u/ada" />');
      expect(res.body).toContain('<meta name="robots" content="noindex" />');
      expect(res.body.match(/og:title/g)).toHaveLength(1);
    } finally {
      process.env = saved;
    }
  });

  it('rejects non-GET methods', async () => {
    const res = mockRes();
    await handler({ method: 'POST', headers: {}, query: {} }, res);
    expect(res.statusCode).toBe(405);
  });
});
