import { describe, it, expect } from 'vitest';
import { RateLimiter, clientKey } from './rateLimit';

describe('RateLimiter', () => {
  it('allows up to the limit inside one window', () => {
    const rl = new RateLimiter(3, 1000);
    expect(rl.check('a', 0).ok).toBe(true);
    expect(rl.check('a', 10).ok).toBe(true);
    expect(rl.check('a', 20).ok).toBe(true);
  });

  it('blocks past the limit and reports when to retry', () => {
    const rl = new RateLimiter(2, 1000);
    rl.check('a', 0);
    rl.check('a', 10);
    const blocked = rl.check('a', 400);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfter).toBe(1);
  });

  it('lets the caller through again once the window rolls over', () => {
    const rl = new RateLimiter(1, 1000);
    expect(rl.check('a', 0).ok).toBe(true);
    expect(rl.check('a', 500).ok).toBe(false);
    expect(rl.check('a', 1000).ok).toBe(true);
  });

  it('keeps callers independent', () => {
    const rl = new RateLimiter(1, 1000);
    expect(rl.check('a', 0).ok).toBe(true);
    expect(rl.check('b', 0).ok).toBe(true);
    expect(rl.check('a', 1).ok).toBe(false);
  });
});

describe('clientKey', () => {
  it('takes the first hop of x-forwarded-for', () => {
    const h = new Headers({ 'x-forwarded-for': '203.0.113.9, 70.41.3.18' });
    expect(clientKey(h)).toBe('203.0.113.9');
  });

  it('falls back to x-real-ip', () => {
    expect(clientKey(new Headers({ 'x-real-ip': '198.51.100.4' }))).toBe(
      '198.51.100.4',
    );
  });

  it('falls back to a constant when nothing identifies the caller', () => {
    expect(clientKey(new Headers())).toBe('local');
  });
});
