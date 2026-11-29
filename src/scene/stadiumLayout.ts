// The stadium and the door that leads to it. Pure — no three.js, no React.
//
// The stadium is not on the island. It stands far out of sight, and a
// freestanding door on the island looks into it: the door and its twin in the
// stadium are the same doorway, the second one moved and turned. Seen from the
// front, the island door shows the stadium; walk through it and the player is
// moved and turned to match, which they cannot notice because the view does
// not change. The twin stands in lane 4 just behind the 100 m start, so you
// step out on your marks, facing down the track. From behind, either door is
// just a frame standing on the ground.

export interface Point {
  x: number;
  z: number;
}

// A standard 400 m track: two 84.39 m straights joined by bends of 36.5 m radius
// (measured on the inside line), eight lanes of 1.22 m. The straights run along X.
export const STRAIGHT = 84.39;
export const BEND_RADIUS = 36.5;
export const LANES = 8;
export const LANE_WIDTH = 1.22;
export const TRACK_OUTER = BEND_RADIUS + LANES * LANE_WIDTH;

/** Centre of the infield, well past the far plane and the fog from the island. */
export const STADIUM: Point = { x: 0, z: -1600 };

/** The 100 m is run in lane 4 of the north straight, west to east, finishing at the end of the straight. */
export const SPRINT_LANE = 4;
export const TRACK_LENGTH = 100;
export const SPRINT_Z = STADIUM.z - (BEND_RADIUS + (SPRINT_LANE - 0.5) * LANE_WIDTH);
export const FINISH_X = STADIUM.x + STRAIGHT / 2;
export const TRACK_START: Point = { x: FINISH_X - TRACK_LENGTH, z: SPRINT_Z };
export const TRACK_FINISH: Point = { x: FINISH_X, z: SPRINT_Z };

/** The sign with my own run on it: on the apron, ahead and to the left as you face down the track. */
export const SIGN: Point = { x: TRACK_START.x + 7, z: SPRINT_Z - 6.8 };

/** The opening, in metres. */
export const DOOR_WIDTH = 1.5;
export const DOOR_HEIGHT = 2.45;

/** A doorway: where it stands, and the way its front faces (you walk through it the other way). */
export interface Doorway extends Point {
  /** Unit normal of the front, on the ground plane. */
  nx: number;
  nz: number;
}

/** The door on the island. Its front faces south (+Z): walk north through it. */
export const DOOR_ISLAND: Doorway = { x: 18, z: 8, nx: 0, nz: 1 };
/** Its twin, in lane 4 behind the start line. Its front faces east, up the track: walk west through it to go back. */
export const DOOR_STADIUM: Doorway = { x: TRACK_START.x - 1.6, z: SPRINT_Z, nx: 1, nz: 0 };

/**
 * The turn from island to stadium, about +Y (three.js sense:
 * x' = x cos a + z sin a, z' = -x sin a + z cos a). Walking north through the
 * island door (-Z) comes out walking east (+X), down the track.
 */
export const PORTAL_TURN = -Math.PI / 2;

const turn = (x: number, z: number, a: number): Point => ({ x: x * Math.cos(a) + z * Math.sin(a), z: -x * Math.sin(a) + z * Math.cos(a) });

/** Where a point on the island lands in the stadium, and back. */
export function toStadium(p: Point): Point {
  const r = turn(p.x - DOOR_ISLAND.x, p.z - DOOR_ISLAND.z, PORTAL_TURN);
  return { x: DOOR_STADIUM.x + r.x, z: DOOR_STADIUM.z + r.z };
}
export function toIsland(p: Point): Point {
  const r = turn(p.x - DOOR_STADIUM.x, p.z - DOOR_STADIUM.z, -PORTAL_TURN);
  return { x: DOOR_ISLAND.x + r.x, z: DOOR_ISLAND.z + r.z };
}
/** Turn a direction (a velocity) the same way. */
export function turnVector(v: Point, toward: 'stadium' | 'island'): Point {
  return turn(v.x, v.z, toward === 'stadium' ? PORTAL_TURN : -PORTAL_TURN);
}

/** How far in front of a doorway a point is (negative behind it), and how far along it. */
export function doorFrame(door: Doorway, p: Point): { ahead: number; along: number } {
  const dx = p.x - door.x, dz = p.z - door.z;
  return { ahead: dx * door.nx + dz * door.nz, along: dx * door.nz - dz * door.nx };
}

/** Seating starts a little outside the track; the player can walk the apron up to it. */
export const STAND_INNER = TRACK_OUTER + 6;
export const STAND_OUTER = STAND_INNER + 26;
export const STADIUM_WALK = STAND_INNER - 1.2;

/** Is this point in the stadium's half of the world? */
export function inStadium(x: number, z: number): boolean {
  return z < STADIUM.z / 2;
}

/** Distance from the track's centre line segment: the stadium is a capsule round it. */
export function capsuleDistance(x: number, z: number): number {
  const half = STRAIGHT / 2;
  const dx = Math.max(Math.abs(x - STADIUM.x) - half, 0);
  return Math.hypot(dx, z - STADIUM.z);
}

/** Keep a position inside the stadium's walkable floor. */
export function clampToStadium(x: number, z: number): Point {
  const d = capsuleDistance(x, z);
  if (d <= STADIUM_WALK || d === 0) return { x, z };
  const half = STRAIGHT / 2;
  const cx = Math.max(-half, Math.min(half, x - STADIUM.x)) + STADIUM.x;
  const k = STADIUM_WALK / d;
  return { x: cx + (x - cx) * k, z: STADIUM.z + (z - STADIUM.z) * k };
}

export type Side = 'island' | 'stadium';

/**
 * Has a step from `from` to `to` gone through a doorway from its front? Then
 * return where the step really ends, on the other side. The swap happens a few
 * centimetres before the plane, so the camera's near plane never cuts into the
 * doorway; it lands just behind the far doorway, so it never swaps straight back.
 */
export function crossDoor(from: Point, to: Point, islandOpen: boolean): { to: Point; side: Side } | null {
  const EARLY = 0.08;
  const through = (door: Doorway) => {
    const a = doorFrame(door, from), b = doorFrame(door, to);
    return a.ahead >= EARLY && b.ahead < EARLY && Math.abs(b.along) < DOOR_WIDTH / 2 - 0.1;
  };
  if (!inStadium(to.x, to.z)) return islandOpen && through(DOOR_ISLAND) ? { to: toStadium(to), side: 'stadium' } : null;
  return through(DOOR_STADIUM) ? { to: toIsland(to), side: 'island' } : null;
}
