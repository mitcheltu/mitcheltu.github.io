import { describe, it, expect } from 'vitest';
import {
  generateTrees,
  isBlocked,
  isOnTrack,
  TREE_COUNT,
  TREE_VARIANTS,
} from './treeLayout';
import { WORLD_RADIUS, groundHeight } from './player/terrain';
import { CHESS, POND, SPAWN, TRACK_START, TRACK_LENGTH } from './worldLayout';

describe('isOnTrack', () => {
  it('covers the lane itself', () => {
    expect(isOnTrack(TRACK_START.x, TRACK_START.z)).toBe(true);
    expect(isOnTrack(TRACK_START.x + TRACK_LENGTH / 2, TRACK_START.z)).toBe(true);
    expect(isOnTrack(TRACK_START.x + TRACK_LENGTH, TRACK_START.z)).toBe(true);
  });

  it('does not cover ground well to the side of it', () => {
    expect(isOnTrack(TRACK_START.x, TRACK_START.z + 30)).toBe(false);
  });

  it('does not cover ground well before or after it', () => {
    expect(isOnTrack(TRACK_START.x - 40, TRACK_START.z)).toBe(false);
    expect(isOnTrack(TRACK_START.x + TRACK_LENGTH + 40, TRACK_START.z)).toBe(false);
  });
});

describe('isBlocked', () => {
  it('blocks the landmarks', () => {
    expect(isBlocked(CHESS.x, CHESS.z)).toBe(true);
    expect(isBlocked(POND.x, POND.z)).toBe(true);
    expect(isBlocked(SPAWN.x, SPAWN.z)).toBe(true);
  });

  it('blocks the running lane', () => {
    expect(isBlocked(TRACK_START.x + 50, TRACK_START.z)).toBe(true);
  });
});

describe('generateTrees', () => {
  const trees = generateTrees();

  it('produces the requested number of trees', () => {
    expect(trees).toHaveLength(TREE_COUNT);
  });

  it('is deterministic, so the forest is the same on every visit', () => {
    expect(generateTrees()).toEqual(generateTrees());
  });

  it('gives a different forest for a different seed', () => {
    expect(generateTrees(TREE_COUNT, 99)).not.toEqual(trees);
  });

  it('never plants on the track or on a landmark', () => {
    for (const t of trees) {
      expect(isBlocked(t.x, t.z)).toBe(false);
    }
  });

  it('never plants where the player would walk into one immediately', () => {
    for (const t of trees) {
      expect(Math.hypot(t.x - SPAWN.x, t.z - SPAWN.z)).toBeGreaterThan(4);
    }
  });

  it('keeps every tree inside the walkable world', () => {
    for (const t of trees) {
      expect(Math.hypot(t.x, t.z)).toBeLessThan(WORLD_RADIUS);
    }
  });

  it('leaves the hub open rather than crowding the middle', () => {
    for (const t of trees) {
      expect(Math.hypot(t.x, t.z)).toBeGreaterThan(10);
    }
  });

  it('sits every tree on the ground', () => {
    for (const t of trees) {
      expect(t.y).toBeCloseTo(groundHeight(t.x, t.z), 6);
    }
  });

  it('varies size, rotation and shape so they do not read as clones', () => {
    expect(new Set(trees.map((t) => t.scale)).size).toBeGreaterThan(100);
    expect(new Set(trees.map((t) => t.variant)).size).toBe(TREE_VARIANTS);
    for (const t of trees) {
      expect(t.variant).toBeGreaterThanOrEqual(0);
      expect(t.variant).toBeLessThan(TREE_VARIANTS);
      expect(t.rotation).toBeGreaterThanOrEqual(0);
      expect(t.rotation).toBeLessThan(Math.PI * 2);
    }
  });

  it('spreads trees around the world rather than into one quadrant', () => {
    const quadrants = [0, 0, 0, 0];
    for (const t of trees) {
      quadrants[(t.x >= 0 ? 0 : 2) + (t.z >= 0 ? 0 : 1)]++;
    }
    for (const q of quadrants) expect(q).toBeGreaterThan(TREE_COUNT / 10);
  });

  it('terminates instead of spinning when nothing can be placed', () => {
    // Asking for more trees than the rejection sampler can fit must return a
    // short list, not hang.
    const many = generateTrees(100_000);
    expect(many.length).toBeLessThanOrEqual(100_000);
    expect(many.length).toBeGreaterThan(0);
  });
});
