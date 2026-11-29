import { describe, it, expect } from 'vitest';
import {
  activeInteractable,
  INTERACTABLES,
  COLLIDERS,
  SPAWN,
  CHESS,
  POND,
  MAILBOX,
  DOOR_ISLAND,
  TRACK_START,
  type Interactable,
} from './worldLayout';
import { groundHeight, WATER_Y, WORLD_RADIUS } from './player/terrain';
import { capsuleDistance, inStadium, STADIUM_WALK } from './stadiumLayout';

describe('layout sanity', () => {
  it('keeps every landmark inside the walkable world', () => {
    for (const spot of [SPAWN, CHESS, POND, MAILBOX, DOOR_ISLAND]) {
      expect(Math.hypot(spot.x, spot.z)).toBeLessThan(WORLD_RADIUS);
      expect(groundHeight(spot.x, spot.z)).toBeGreaterThan(WATER_Y + 0.5);
    }
    // The sprint starts in the stadium, inside where you can walk.
    expect(inStadium(TRACK_START.x, TRACK_START.z)).toBe(true);
    expect(capsuleDistance(TRACK_START.x, TRACK_START.z)).toBeLessThan(STADIUM_WALK);
  });

  it('does not spawn the player inside a collider', () => {
    for (const c of COLLIDERS) {
      expect(Math.hypot(SPAWN.x - c.x, SPAWN.z - c.z)).toBeGreaterThan(
        c.radius + 1,
      );
    }
  });

  it('does not spawn the player already inside an interaction radius', () => {
    expect(activeInteractable(SPAWN.x, SPAWN.z)).toBeNull();
  });

  it('gives every interactable a reach larger than its collider', () => {
    for (const it of INTERACTABLES) {
      const c = COLLIDERS.find((c) => c.x === it.x && c.z === it.z);
      if (c) expect(it.radius).toBeGreaterThan(c.radius);
    }
  });

  it('has unique interactable ids', () => {
    expect(new Set(INTERACTABLES.map((i) => i.id)).size).toBe(
      INTERACTABLES.length,
    );
  });
});

describe('activeInteractable', () => {
  const a: Interactable = { id: 'chess', x: 0, z: 0, radius: 3, label: 'A' };
  const b: Interactable = { id: 'pond', x: 4, z: 0, radius: 3, label: 'B' };

  it('returns null when the player is out of range of everything', () => {
    expect(activeInteractable(50, 50, [a, b])).toBeNull();
  });

  it('returns the one the player is standing in', () => {
    expect(activeInteractable(1, 0, [a, b])?.id).toBe('chess');
  });

  it('picks the nearest when radii overlap', () => {
    // x = 2.5 is inside both (2.5 from a, 1.5 from b) — b is nearer.
    expect(activeInteractable(2.5, 0, [a, b])?.id).toBe('pond');
    expect(activeInteractable(1.5, 0, [a, b])?.id).toBe('chess');
  });

  it('treats the radius as inclusive at the boundary', () => {
    expect(activeInteractable(3, 0, [a])?.id).toBe('chess');
    expect(activeInteractable(3.0001, 0, [a])).toBeNull();
  });
});
