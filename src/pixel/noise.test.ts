import { describe, expect, it } from 'vitest';
import { createNoise, smoothstep } from './noise';

describe('createNoise', () => {
  it('is deterministic for a seed', () => {
    const a = createNoise(7), b = createNoise(7);
    expect(a.fbm(3.2, 9.7)).toBe(b.fbm(3.2, 9.7));
  });

  it('stays within 0..1 and varies smoothly', () => {
    const n = createNoise(3);
    let prev = n.noise(0, 0);
    for (let i = 1; i < 400; i++) {
      const x = i * 0.05, v = n.noise(x, x * 0.7);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
      expect(Math.abs(v - prev)).toBeLessThan(0.2);
      prev = v;
    }
  });

  it('wraps without seams across the lattice', () => {
    const n = createNoise(5);
    expect(n.noise(64, 10.5)).toBeCloseTo(n.noise(0, 10.5), 6);
  });
});

describe('smoothstep', () => {
  it('clamps and eases', () => {
    expect(smoothstep(0, 1, -1)).toBe(0);
    expect(smoothstep(0, 1, 2)).toBe(1);
    expect(smoothstep(0, 1, 0.5)).toBe(0.5);
  });
});
