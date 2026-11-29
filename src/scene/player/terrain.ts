// Ground geometry for the walkable world. Pure — no three.js, no React.
//
// The island is the cap of a very large sphere (a gentle curve to the horizon)
// that gives way to a beach round a wobbly shoreline and slopes on under the
// sea. You can wade in, but not out of your depth. The stadium, far away
// through the door, has a flat floor of its own. Every height is analytic, so
// walking never needs a raycast.

import { clampToStadium, inStadium } from '../stadiumLayout';

export const HILL_RADIUS = 3000;

/** Ground height at the origin. Everything already placed assumes y = 0. */
export const HILL_TOP_Y = 0;

/** The sea. */
export const WATER_Y = -1.4;

/** Mean radius of the island at the waterline region; the beach is the last BEACH_WIDTH of it. */
export const ISLAND_RADIUS = 52;
export const BEACH_WIDTH = 8;

/** How deep you may wade before the sea stops you. */
export const WADE_DEPTH = 0.75;

/** Bounds everything on the island: the farthest anyone can wade. */
export const WORLD_RADIUS = 62;

/** Camera height above the ground, in world units (roughly eye level). */
export const EYE_HEIGHT = 1.7;

const SEABED_Y = -9;

/** Radius where the beach starts, by angle. The coast wobbles so it reads as land, not a disc. */
export function shoreAt(angle: number): number {
  return ISLAND_RADIUS * (1 + 0.05 * Math.sin(angle * 3 + 0.5) + 0.03 * Math.sin(angle * 7 + 1.2));
}

function cap(d2: number): number {
  const inside = HILL_RADIUS * HILL_RADIUS - d2;
  if (inside <= 0) return HILL_TOP_Y - HILL_RADIUS;
  return Math.sqrt(inside) - HILL_RADIUS + HILL_TOP_Y;
}

/** How far past the start of the beach a point is (negative inland). */
export function beachDepth(x: number, z: number): number {
  return Math.hypot(x, z) - (shoreAt(Math.atan2(z, x)) - BEACH_WIDTH);
}

/** Ground height at (x, z). */
export function groundHeight(x: number, z: number): number {
  if (inStadium(x, z)) return 0;
  const base = cap(x * x + z * z);
  const s = beachDepth(x, z);
  if (s <= 0) return base;
  return Math.max(SEABED_Y, base - (0.1 * s + 0.006 * s * s));
}

/** Pull a position back to where the ground is walkable: on the island and no deeper than wading. */
export function clampToWorld(x: number, z: number): { x: number; z: number } {
  if (inStadium(x, z)) return clampToStadium(x, z);
  const floor = WATER_Y - WADE_DEPTH;
  if (groundHeight(x, z) >= floor) return { x, z };
  const d = Math.hypot(x, z);
  if (d === 0) return { x, z };
  // The ground only falls outward, so bisect along the ray for the wading limit.
  let lo = 0, hi = d;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (groundHeight((x / d) * mid, (z / d) * mid) >= floor) lo = mid; else hi = mid;
  }
  return { x: (x / d) * lo, z: (z / d) * lo };
}

export interface Collider {
  x: number;
  z: number;
  radius: number;
}

/** Push a position out of any collider it has entered.
 *
 *  Cylinders rather than boxes: everything solid in this world is a table, a
 *  trunk, or a rock, and a radius test is both cheaper and kinder to walk
 *  against than an AABB's corners. */
export function resolveColliders(
  x: number,
  z: number,
  playerRadius: number,
  colliders: readonly Collider[],
): { x: number; z: number } {
  let px = x;
  let pz = z;
  for (const c of colliders) {
    const dx = px - c.x;
    const dz = pz - c.z;
    const min = c.radius + playerRadius;
    const d = Math.hypot(dx, dz);
    if (d >= min) continue;
    if (d === 0) {
      // Degenerate: dead centre. Nudge along +x so the direction is defined.
      px = c.x + min;
      continue;
    }
    const k = min / d;
    px = c.x + dx * k;
    pz = c.z + dz * k;
  }
  return { x: px, z: pz };
}
