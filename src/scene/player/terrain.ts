// Ground geometry for the walkable world. Pure — no three.js, no React.
//
// The ground is the cap of a very large sphere, which is what gives the horizon
// its gentle curve. Because it is analytic we never have to raycast for ground
// height: every query is a square root.
//
// The sphere is centred at (0, -HILL_RADIUS, 0) so that its top touches y = 0
// exactly at the origin — which is where the tables and pond already sit.

/** Sphere radius. Sized so the ground stays walkable across the whole world:
 *  at the rim it has dropped only ~2 units. The old value (60) produced a
 *  27-unit drop over the same span, which existed to sell the tilt-shift
 *  miniature look we no longer use. */
export const HILL_RADIUS = 3000;

/** Ground height at the origin. Everything already placed assumes y = 0. */
export const HILL_TOP_Y = 0;

/** How far from the origin a player may walk. Large enough to contain a real
 *  100-unit sprint course with room to spare. */
export const WORLD_RADIUS = 110;

/** Camera height above the ground, in world units (roughly eye level). */
export const EYE_HEIGHT = 1.7;

/** Ground height at (x, z). Outside the sphere this clamps to the rim rather
 *  than returning NaN from a negative square root. */
export function groundHeight(x: number, z: number): number {
  const d2 = x * x + z * z;
  const inside = HILL_RADIUS * HILL_RADIUS - d2;
  if (inside <= 0) return HILL_TOP_Y - HILL_RADIUS;
  return Math.sqrt(inside) - HILL_RADIUS + HILL_TOP_Y;
}

/** Pull a position back inside the walkable disc, preserving its direction. */
export function clampToWorld(x: number, z: number): { x: number; z: number } {
  const d = Math.hypot(x, z);
  if (d <= WORLD_RADIUS || d === 0) return { x, z };
  const k = WORLD_RADIUS / d;
  return { x: x * k, z: z * k };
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
