// Where everything stands in the world, in one place.
//
// Positions used to be scattered as private constants inside each scene
// component (STATION_POS in ChessStation, POND_POS in Pond). Now that the
// player physically walks between them, spawn point, colliders, interaction
// radii and seated camera poses all have to agree, so they live together.

import type { Collider } from './player/terrain';

export interface Spot {
  x: number;
  z: number;
}

/** Player spawn. Placed south of the hub, facing the chess table. */
export const SPAWN: Spot = { x: -18, z: 30 };

export const CHESS: Spot = { x: 0, z: -2 };
export const POND: Spot = { x: -15, z: 4 };
export const TRACK_START: Spot = { x: 18, z: 8 };

/** Length of the sprint course, in world units (metres). It runs due +X from
 *  TRACK_START, so the finish line sits at x = TRACK_START.x + TRACK_LENGTH.
 *  The far end is past the walkable rim on purpose: the run is a scripted
 *  camera move, not something the player walks, and the ground sphere extends
 *  well beyond the rim anyway. */
export const TRACK_LENGTH = 100;

/** Where the runner ends up. */
export const TRACK_FINISH: Spot = {
  x: TRACK_START.x + TRACK_LENGTH,
  z: TRACK_START.z,
};

/** Solid things the player cannot walk through. Cylinders, radius in units. */
export const COLLIDERS: readonly Collider[] = [
  { x: CHESS.x, z: CHESS.z, radius: 0.95 }, // chess table
  { x: POND.x, z: POND.z, radius: 2.1 }, // pond water + rim
];

export type InteractionTarget = 'chess' | 'pond' | 'track';

export interface Interactable {
  id: InteractionTarget;
  x: number;
  z: number;
  /** How close the player must be before the prompt appears. */
  radius: number;
  /** Shown next to the key hint in the reticle. */
  label: string;
}

export const INTERACTABLES: readonly Interactable[] = [
  { id: 'chess', x: CHESS.x, z: CHESS.z, radius: 2.6, label: 'Play a move' },
  { id: 'pond', x: POND.x, z: POND.z, radius: 3.6, label: 'Cast a line' },
  { id: 'track', x: TRACK_START.x, z: TRACK_START.z, radius: 3.2, label: 'Run the 100m' },
];

/**
 * The interactable the player can currently use: the nearest one whose radius
 * they are standing inside, or null.
 *
 * Nearest rather than first-match, so overlapping radii resolve to whatever the
 * player is most obviously standing at.
 */
export function activeInteractable(
  x: number,
  z: number,
  list: readonly Interactable[] = INTERACTABLES,
): Interactable | null {
  let best: Interactable | null = null;
  let bestDist = Infinity;
  for (const it of list) {
    const d = Math.hypot(x - it.x, z - it.z);
    if (d > it.radius) continue;
    if (d < bestDist) {
      best = it;
      bestDist = d;
    }
  }
  return best;
}
