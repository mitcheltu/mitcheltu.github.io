import { describe, it, expect } from 'vitest';
import {
  groundHeight,
  clampToWorld,
  resolveColliders,
  HILL_RADIUS,
  HILL_TOP_Y,
  WORLD_RADIUS,
} from './terrain';

describe('groundHeight', () => {
  it('is exactly the reference height at the origin', () => {
    expect(groundHeight(0, 0)).toBeCloseTo(HILL_TOP_Y, 10);
  });

  it('falls away from the origin', () => {
    expect(groundHeight(20, 0)).toBeLessThan(groundHeight(5, 0));
    expect(groundHeight(5, 0)).toBeLessThan(groundHeight(0, 0));
  });

  it('is radially symmetric', () => {
    expect(groundHeight(0, 30)).toBeCloseTo(groundHeight(30, 0), 10);
    expect(groundHeight(-30, 0)).toBeCloseTo(groundHeight(30, 0), 10);
  });

  it('stays gentle across the whole walkable world', () => {
    // The point of the large radius: the edge of the world must still be
    // comfortably walkable rather than a hillside.
    const drop = groundHeight(0, 0) - groundHeight(WORLD_RADIUS, 0);
    expect(drop).toBeGreaterThan(0);
    expect(drop).toBeLessThan(3);
  });

  it('does not produce NaN outside the sphere', () => {
    expect(Number.isFinite(groundHeight(HILL_RADIUS * 2, 0))).toBe(true);
  });
});

describe('clampToWorld', () => {
  it('leaves interior positions untouched', () => {
    expect(clampToWorld(3, -4)).toEqual({ x: 3, z: -4 });
  });

  it('pulls exterior positions back to the rim, keeping direction', () => {
    const { x, z } = clampToWorld(300, 0);
    expect(x).toBeCloseTo(WORLD_RADIUS, 6);
    expect(z).toBeCloseTo(0, 6);
  });

  it('preserves the heading when clamping a diagonal', () => {
    const { x, z } = clampToWorld(1000, 1000);
    expect(Math.hypot(x, z)).toBeCloseTo(WORLD_RADIUS, 6);
    expect(x).toBeCloseTo(z, 6);
  });

  it('handles the origin without dividing by zero', () => {
    expect(clampToWorld(0, 0)).toEqual({ x: 0, z: 0 });
  });
});

describe('resolveColliders', () => {
  const table = { x: 0, z: 3, radius: 1 };

  it('leaves a position outside every collider alone', () => {
    expect(resolveColliders(10, 10, 0.35, [table])).toEqual({ x: 10, z: 10 });
  });

  it('pushes an intruding position out to the contact distance', () => {
    const { x, z } = resolveColliders(0, 3.5, 0.35, [table]);
    expect(Math.hypot(x - table.x, z - table.z)).toBeCloseTo(1.35, 6);
  });

  it('pushes out along the approach direction, not an arbitrary axis', () => {
    const { x, z } = resolveColliders(0.5, 3.5, 0.35, [table]);
    expect(x).toBeGreaterThan(0);
    expect(z).toBeGreaterThan(3);
  });

  it('resolves a dead-centre overlap instead of dividing by zero', () => {
    const { x, z } = resolveColliders(table.x, table.z, 0.35, [table]);
    expect(Number.isFinite(x)).toBe(true);
    expect(Number.isFinite(z)).toBe(true);
    expect(Math.hypot(x - table.x, z - table.z)).toBeCloseTo(1.35, 6);
  });

  it('handles several colliders in sequence', () => {
    const a = { x: 0, z: 0, radius: 1 };
    const b = { x: 3, z: 0, radius: 1 };
    const out = resolveColliders(0.2, 0, 0.3, [a, b]);
    expect(Math.hypot(out.x - a.x, out.z - a.z)).toBeGreaterThanOrEqual(1.29);
  });
});
