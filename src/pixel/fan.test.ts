import { describe, expect, it } from 'vitest';
import { createFluid } from './fluid';
import { blowFan, gustAt } from './fan';

const at = (f: ReturnType<typeof createFluid>, i: number, j: number) => f.u[j * f.nx + i];

describe('blowFan', () => {
  it('pushes air along the direction the fan faces', () => {
    const f = createFluid(60, 40);
    blowFan(f, { x: 100, y: 200, angle: 0, on: true }, 10, 10, 0.4, 1 / 60);
    expect(at(f, 20, 20)).toBeGreaterThan(0);
  });

  it('does nothing behind the fan or when it is off', () => {
    const f = createFluid(60, 40);
    blowFan(f, { x: 300, y: 200, angle: 0, on: true }, 10, 10, 0.4, 1 / 60);
    expect(at(f, 20, 20)).toBe(0);
    const g = createFluid(60, 40);
    blowFan(g, { x: 100, y: 200, angle: 0, on: false }, 10, 10, 0.4, 1 / 60);
    expect(g.u.every((x) => x === 0)).toBe(true);
  });

  it('blows in gusts rather than a constant stream', () => {
    const values = Array.from({ length: 60 }, (_, i) => gustAt(i * 0.05));
    expect(Math.min(...values)).toBeLessThan(0.5);
    expect(Math.max(...values)).toBeGreaterThan(0.9);
  });
});
