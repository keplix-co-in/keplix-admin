// L-02 (docs/LOOPHOLE_AUDIT_2026-12-03.md): the portal's CSP still allows
// script 'unsafe-inline' (fix needs a Next nonce, tracked in the portal repo).
// The admin SPA is already strict; this guards it from regressing to the
// portal's weaker policy.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const cfg = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
const csp = cfg.headers
  .flatMap((h) => h.headers)
  .find((h) => h.key === 'Content-Security-Policy').value;
const directive = (name) =>
  csp.split(';').map((d) => d.trim()).find((d) => d.startsWith(`${name} `));

describe('admin CSP (vercel.json)', () => {
  it('script-src is self-only: no unsafe-inline/unsafe-eval', () => {
    const s = directive('script-src');
    expect(s).toBe("script-src 'self'");
  });
  it('forbids framing and objects', () => {
    expect(directive('frame-ancestors')).toBe("frame-ancestors 'none'");
    expect(directive('object-src')).toBe("object-src 'none'");
  });
});
