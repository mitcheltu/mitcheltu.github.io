// Where everything stands in the world, in one place.
//
// Positions used to be scattered as private constants inside each scene
// component (STATION_POS in ChessStation, POND_POS in Pond). Now that the
// player physically walks between them, spawn point, colliders, interaction
// radii and seated camera poses all have to agree, so they live together.

import type { Collider } from './player/terrain';
import { DOOR_ISLAND, DOOR_STADIUM, DOOR_WIDTH, SIGN, TRACK_START } from './stadiumLayout';

export interface Spot {
  x: number;
  z: number;
}

/** Player spawn. Placed south of the hub, facing the chess table. */
export const SPAWN: Spot = { x: -18, z: 30 };

export const CHESS: Spot = { x: 0, z: -2 };
export const POND: Spot = { x: -15, z: 4 };
/** Radius of the pond's water. */
export const POND_RADIUS = 3;
/** The mailbox, beside the path from where you arrive. */
export const MAILBOX: Spot = { x: -14.6, z: 22.4 };

// The sprint now lives in the stadium, through the door (see stadiumLayout.ts).
export { TRACK_START, TRACK_FINISH, TRACK_LENGTH, DOOR_ISLAND, DOOR_STADIUM } from './stadiumLayout';

/** Solid things the player cannot walk through. Cylinders, radius in units. */
export const COLLIDERS: readonly Collider[] = [
  { x: CHESS.x, z: CHESS.z, radius: 0.95 }, // chess table
  { x: POND.x, z: POND.z, radius: POND_RADIUS + 0.3 }, // pond water + rim
  { x: MAILBOX.x, z: MAILBOX.z, radius: 0.35 },
  // Door posts, on both sides of the doorway.
  ...[DOOR_ISLAND, DOOR_STADIUM].flatMap((d) => [-1, 1].map((s) => ({ x: d.x + s * d.nz * (DOOR_WIDTH / 2 + 0.12), z: d.z - s * d.nx * (DOOR_WIDTH / 2 + 0.12), radius: 0.16 }))),
];

export type InteractionTarget = 'chess' | 'pond' | 'track' | 'door' | 'mail' | 'video';

export interface Interactable {
  id: InteractionTarget;
  x: number;
  z: number;
  /** How close the player must be before the prompt appears. */
  radius: number;
  /** Spoken by screen readers with the key hint; the reticle shows an icon. */
  label: string;
}

export const INTERACTABLES: readonly Interactable[] = [
  { id: 'chess', x: CHESS.x, z: CHESS.z, radius: 2.6, label: 'Play chess' },
  { id: 'pond', x: POND.x, z: POND.z, radius: POND_RADIUS + 1.7, label: 'Fish' },
  { id: 'track', x: TRACK_START.x, z: TRACK_START.z, radius: 3.6, label: 'Run the 100m' },
  { id: 'door', x: DOOR_ISLAND.x, z: DOOR_ISLAND.z + 1.4, radius: 2.2, label: 'Open the door' },
  { id: 'mail', x: MAILBOX.x, z: MAILBOX.z, radius: 2.6, label: 'Send a letter' },
  { id: 'video', x: SIGN.x, z: SIGN.z, radius: 2.8, label: 'Watch my 100 m' },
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
