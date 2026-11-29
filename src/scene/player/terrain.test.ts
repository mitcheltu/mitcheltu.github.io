import { describe, it, expect } from 'vitest';
import {
  groundHeight,
  clampToWorld,
  resolveColliders,
  shoreAt,
  BEACH_WIDTH,
  HILL_RADIUS,
  HILL_TOP_Y,
  WADE_DEPTH,
  WATER_Y,
  WORLD_RADIUS,
} from './terrain';
import { capsuleDistance, crossDoor, DOOR_ISLAND, DOOR_STADIUM, DOOR_WIDTH, STADIUM, STADIUM_WALK, toIsland, toStadium, TRACK_START, turnVector } from '../stadiumLayout';

describe('groundHeight', () => {
  it('is exactly the reference height at the origin', () => {
    expect(groundHeight(0, 0)).toBeCloseTo(HILL_TOP_Y, 10);
  });

  it('falls away from the origin', () => {
    expect(groundHeight(20, 0)).toBeLessThan(groundHeight(5, 0));
    expect(groundHeight(5, 0)).toBeLessThan(groundHeight(0, 0));
  });

  it('stays gentle across the grass', () => {
    for (let a = 0; a < Math.PI * 2; a += 0.3) {
      const r = shoreAt(a) - BEACH_WIDTH - 0.5;
      expect(groundHeight(Math.cos(a) * r, Math.sin(a) * r)).toBeGreaterThan(-1);
    }
  });

  it('runs down the beach and on under the sea', () => {
    const a = 1, r = shoreAt(a);
    const dry = groundHeight(Math.cos(a) * (r - BEACH_WIDTH), Math.sin(a) * (r - BEACH_WIDTH));
    const wet = groundHeight(Math.cos(a) * (r + 10), Math.sin(a) * (r + 10));
    expect(dry).toBeGreaterThan(WATER_Y);
    expect(wet).toBeLessThan(WATER_Y - 1);
  });

  it('is flat in the stadium', () => {
    expect(groundHeight(STADIUM.x, STADIUM.z)).toBe(0);
    expect(groundHeight(TRACK_START.x, TRACK_START.z)).toBe(0);
  });

  it('does not produce NaN anywhere', () => {
    expect(Number.isFinite(groundHeight(HILL_RADIUS * 2, 0))).toBe(true);
  });
});

describe('clampToWorld', () => {
  it('leaves interior positions untouched', () => {
    expect(clampToWorld(3, -4)).toEqual({ x: 3, z: -4 });
  });

  it('lets you wade in, but stops you out of your depth', () => {
    const { x, z } = clampToWorld(300, 0);
    expect(z).toBeCloseTo(0, 6);
    expect(x).toBeGreaterThan(shoreAt(0) - 2);
    expect(groundHeight(x, z)).toBeGreaterThanOrEqual(WATER_Y - WADE_DEPTH - 1e-3);
    expect(groundHeight(x, z)).toBeLessThan(WATER_Y);
  });

  it('preserves the heading when clamping a diagonal', () => {
    const { x, z } = clampToWorld(1000, 1000);
    expect(x).toBeCloseTo(z, 6);
    expect(Math.hypot(x, z)).toBeLessThan(WORLD_RADIUS);
  });

  it('keeps you inside the stadium', () => {
    const out = clampToWorld(STADIUM.x, STADIUM.z - 500);
    expect(capsuleDistance(out.x, out.z)).toBeCloseTo(STADIUM_WALK, 4);
    expect(clampToWorld(STADIUM.x, STADIUM.z)).toEqual({ x: STADIUM.x, z: STADIUM.z });
  });

  it('handles the origin without dividing by zero', () => {
    expect(clampToWorld(0, 0)).toEqual({ x: 0, z: 0 });
  });
});

describe('crossDoor', () => {
  const front = (d = 0.2) => ({ x: DOOR_ISLAND.x, z: DOOR_ISLAND.z + d });

  it('takes you to the 100 m start when you walk through the open door from the front', () => {
    const crossed = crossDoor(front(0.2), front(0), true)!;
    expect(crossed.side).toBe('stadium');
    // Just behind the stadium twin, which stands in lane 4 behind the start line.
    expect(crossed.to.z).toBeCloseTo(DOOR_STADIUM.z, 6);
    expect(crossed.to.x).toBeLessThan(DOOR_STADIUM.x + 0.1);
    expect(DOOR_STADIUM.z).toBeCloseTo(TRACK_START.z, 6);
    expect(TRACK_START.x - DOOR_STADIUM.x).toBeGreaterThan(0);
    expect(TRACK_START.x - DOOR_STADIUM.x).toBeLessThan(3);
  });

  it('turns you to face down the track', () => {
    // North through the island door comes out east, the way the 100 m runs.
    expect(turnVector({ x: 0, z: -1 }, 'stadium').x).toBeCloseTo(1, 6);
    expect(turnVector({ x: 0, z: -1 }, 'stadium').z).toBeCloseTo(0, 6);
  });

  it('does nothing when the door is shut, from behind, or beside the doorway', () => {
    expect(crossDoor(front(0.2), front(0), false)).toBeNull();
    expect(crossDoor(front(-0.3), front(0.3), true)).toBeNull();
    const beside = { x: DOOR_ISLAND.x + DOOR_WIDTH, z: DOOR_ISLAND.z + 0.2 };
    expect(crossDoor(beside, { ...beside, z: DOOR_ISLAND.z }, true)).toBeNull();
  });

  it('brings you back through the stadium door, walking west', () => {
    const from = { x: DOOR_STADIUM.x + 0.2, z: DOOR_STADIUM.z };
    const crossed = crossDoor(from, { x: DOOR_STADIUM.x, z: DOOR_STADIUM.z }, true)!;
    expect(crossed.side).toBe('island');
    expect(crossed.to.x).toBeCloseTo(DOOR_ISLAND.x, 6);
    // Coming the other way through it from behind does nothing.
    expect(crossDoor({ x: DOOR_STADIUM.x - 0.3, z: DOOR_STADIUM.z }, { x: DOOR_STADIUM.x + 0.3, z: DOOR_STADIUM.z }, true)).toBeNull();
  });

  it('lands you just past the far doorway, so you do not bounce straight back', () => {
    const crossed = crossDoor(front(0.1), front(0.05), true)!;
    expect(crossDoor(crossed.to, { x: crossed.to.x + 0.3, z: crossed.to.z }, true)).toBeNull();
    const back = crossDoor({ x: DOOR_STADIUM.x + 0.1, z: DOOR_STADIUM.z }, { x: DOOR_STADIUM.x + 0.05, z: DOOR_STADIUM.z }, true)!;
    expect(crossDoor(back.to, { x: back.to.x, z: back.to.z + 0.3 }, true)).toBeNull();
  });

  it('maps the two doorways onto each other', () => {
    const p = { x: DOOR_ISLAND.x + 0.4, z: DOOR_ISLAND.z - 0.7 };
    const there = toIsland(toStadium(p));
    expect(there.x).toBeCloseTo(p.x, 9);
    expect(there.z).toBeCloseTo(p.z, 9);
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
