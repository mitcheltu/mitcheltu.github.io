// Where the trees stand. Pure — no three.js, no React.
//
// Placement is deterministic from a seed rather than random at runtime. Two
// reasons: the world must look the same on every visit (it is a *place*, and a
// forest that reshuffles on reload is not one), and a fixed layout can be
// asserted in tests to keep trees out of the track and off the player's head.

import { distanceToPaths } from './forestPaths';
import { BEACH_WIDTH, WORLD_RADIUS, groundHeight, shoreAt } from './player/terrain';
import { CHESS, DOOR_ISLAND, MAILBOX, POND, SPAWN } from './worldLayout';

export interface Tree {
  x: number;
  z: number;
  y: number;
  /** Overall size multiplier. */
  scale: number;
  /** Rotation about Y, so identical meshes do not read as clones. */
  rotation: number;
  /** Which of the canopy variants to use. */
  variant: number;
}

export const TREE_COUNT = 300;
export const TREE_VARIANTS = 3;

/** Nothing may grow within this distance of a landmark. */
const CLEARANCES = [
  { x: CHESS.x, z: CHESS.z, radius: 9 },
  { x: POND.x, z: POND.z, radius: 6.5 },
  { x: SPAWN.x, z: SPAWN.z, radius: 5 },
  { x: MAILBOX.x, z: MAILBOX.z, radius: 3 },
  // The door stands in a little glade, so it reads from across the island.
  { x: DOOR_ISLAND.x, z: DOOR_ISLAND.z, radius: 6 },
];

/** Trees start beyond this radius, so the hub stays open ground. */
const INNER_RADIUS = 7;
/** ...and stop short of the beach. */
const BEACH_MARGIN = 1.5;

/** Trunk radius used for collision. Deliberately tighter than the visible
 *  trunk so brushing past a tree does not feel like hitting a wall. */
export const TRUNK_COLLIDER_RADIUS = 0.3;

/** 0.1..1: how thickly trees grow here. A few overlapping waves, so groves have soft, irregular edges. */
export function groveDensity(x: number, z: number): number {
  const n = 0.5 + 0.28 * Math.sin(x * 0.07 + 1.3) * Math.cos(z * 0.06 - 0.4) + 0.22 * Math.sin((x - z) * 0.045 + 2.1);
  const t = Math.min(1, Math.max(0, (n - 0.38) / 0.3));
  return 0.1 + 0.9 * t * t * (3 - 2 * t);
}

/** Mulberry32 — small, fast, and identical across runs and platforms. */
function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Is this spot too close to something the player needs to reach? */
export function isBlocked(x: number, z: number): boolean {
  if (distanceToPaths(x, z) < 2.2) return true;
  if (Math.hypot(x, z) > shoreAt(Math.atan2(z, x)) - BEACH_WIDTH - BEACH_MARGIN) return true;
  return CLEARANCES.some((c) => Math.hypot(x - c.x, z - c.z) < c.radius);
}

/**
 * Scatter trees over the world.
 *
 * Rejection sampling against the clearances, with a cap on attempts so a
 * pathological config cannot spin forever — it just yields fewer trees.
 */
export function generateTrees(count = TREE_COUNT, seed = 1337): Tree[] {
  const rng = makeRng(seed);
  const trees: Tree[] = [];
  const maxRadius = WORLD_RADIUS;
  const maxAttempts = count * 40;

  for (let attempt = 0; attempt < maxAttempts && trees.length < count; attempt++) {
    // sqrt() on the radius keeps the density even; sampling radius uniformly
    // would crowd everything into the middle.
    const t = rng();
    const radius = Math.sqrt(
      t * (maxRadius * maxRadius - INNER_RADIUS * INNER_RADIUS)
        + INNER_RADIUS * INNER_RADIUS,
    );
    const angle = rng() * Math.PI * 2;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;

    if (isBlocked(x, z)) continue;
    // Groves rather than an even scatter: thin out where the grove field is low.
    if (rng() > groveDensity(x, z)) continue;

    trees.push({
      x,
      z,
      y: groundHeight(x, z),
      scale: 1.05 + rng() * 1.1,
      rotation: rng() * Math.PI * 2,
      variant: Math.floor(rng() * TREE_VARIANTS),
    });
  }

  return trees;
}

/** Trunks as collision cylinders, so you cannot walk through the forest.
 *  ~260 distance checks per frame is nothing next to rendering it. */
export function treeColliders(trees: Tree[] = generateTrees()) {
  return trees.map((t) => ({
    x: t.x,
    z: t.z,
    radius: TRUNK_COLLIDER_RADIUS * t.scale,
  }));
}
