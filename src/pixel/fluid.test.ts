import { describe, expect, it } from 'vitest';
import { createFluid, maxDivergence, stepFluid, stir } from './fluid';

const centroidX = (f: { nx: number; ny: number; dye: Float32Array }) => {
  let m = 0, mx = 0;
  for (let j = 0; j < f.ny; j++) for (let i = 0; i < f.nx; i++) { const d = f.dye[j * f.nx + i]; m += d; mx += d * i; }
  return mx / m;
};

describe('stir', () => {
  it('pulls nearby velocity toward the stirring velocity and leaves far cells alone', () => {
    const f = createFluid(40, 30);
    stir(f, 20, 15, 30, 0, 3, 1);
    expect(f.u[15 * 40 + 20]).toBeGreaterThan(20);
    expect(f.u[15 * 40 + 2]).toBe(0);
  });
});

describe('stepFluid', () => {
  it('projects the velocity towards divergence-free', () => {
    const f = createFluid(40, 30);
    for (let j = 5; j < 25; j++) for (let i = 5; i < 35; i++) { f.u[j * 40 + i] = i - 20; f.v[j * 40 + i] = j - 15; }
    const before = maxDivergence(f);
    stepFluid(f, 1 / 60, { relax: 0, damping: 0 });
    expect(maxDivergence(f)).toBeLessThan(before * 0.5);
  });

  it('carries dye along the flow', () => {
    const f = createFluid(60, 20);
    for (let j = 0; j < 20; j++) for (let i = 10; i < 16; i++) f.dye[j * 60 + i] = 1;
    f.u.fill(12);
    const x0 = centroidX(f);
    for (let k = 0; k < 6; k++) stepFluid(f, 1 / 60, { relax: 0, damping: 0, iterations: 0 });
    expect(centroidX(f)).toBeGreaterThan(x0 + 0.8);
  });

  it('relaxes dye back toward the base field when the air is still', () => {
    const f = createFluid(10, 10);
    f.base.fill(1);
    stepFluid(f, 0.5, { relax: 1, damping: 0 });
    expect(f.dye[55]).toBeGreaterThan(0.4);
    expect(f.dye[55]).toBeLessThanOrEqual(1);
  });

  it('lets moving air die down', () => {
    const f = createFluid(20, 20);
    f.u.fill(5);
    stepFluid(f, 0.5, { relax: 0, damping: 2 });
    expect(Math.abs(f.u[210])).toBeLessThan(5);
  });
});
