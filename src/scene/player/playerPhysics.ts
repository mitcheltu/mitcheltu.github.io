// Locomotion physics. Pure — no three.js, no React, no global time.
//
// The important choice here is how velocity approaches its target.
//
// Most three.js walking tutorials write `v += (target - v) * 0.3` per frame.
// That is a fixed *fraction per frame*, so the feel of the character silently
// changes with framerate: the same code accelerates roughly twice as hard at
// 120fps as at 60fps. Instead we use the continuous form
//
//     v += (target - v) * (1 - exp(-k * dt))
//
// which converges to the same curve regardless of how the frame time is
// chopped up. One long step and ten short steps land in the same place.

export interface MoveInput {
  /** -1 back … +1 forward */
  forward: number;
  /** -1 left … +1 right */
  right: number;
  sprint: boolean;
}

export interface Vec2 {
  x: number;
  z: number;
}

export interface PhysicsConfig {
  walkSpeed: number;
  sprintSpeed: number;
  /** Rate constant while accelerating toward a non-zero target. Higher = snappier. */
  accel: number;
  /** Rate constant while coasting to a stop. Lower than accel gives a little
   *  weight — you do not halt the instant you release the key. */
  decel: number;
}

export const DEFAULT_PHYSICS: PhysicsConfig = {
  walkSpeed: 3.4,
  sprintSpeed: 6.2,
  accel: 11,
  decel: 8,
};

export const NO_INPUT: MoveInput = { forward: 0, right: 0, sprint: false };

/**
 * The velocity the player is *trying* to have, in world space.
 *
 * `yaw` is the camera's heading in radians, measured the way three.js reports
 * it: 0 looks down -Z, and yaw increases turning left (toward -X).
 *
 * Diagonal input is normalized, so holding W+D is not 41% faster than holding W
 * alone — a bug present in a surprising number of published examples.
 */
export function desiredVelocity(
  input: MoveInput,
  yaw: number,
  cfg: PhysicsConfig = DEFAULT_PHYSICS,
): Vec2 {
  const len = Math.hypot(input.forward, input.right);
  if (len === 0) return { x: 0, z: 0 };

  const f = input.forward / len;
  const r = input.right / len;
  const speed = input.sprint ? cfg.sprintSpeed : cfg.walkSpeed;

  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);

  // Forward is (-sin yaw, -cos yaw); right is (cos yaw, -sin yaw).
  return {
    x: (-f * sin + r * cos) * speed,
    z: (-f * cos - r * sin) * speed,
  };
}

/** Frame-rate independent exponential approach toward `desired`. */
export function stepVelocity(
  current: Vec2,
  desired: Vec2,
  dt: number,
  cfg: PhysicsConfig = DEFAULT_PHYSICS,
): Vec2 {
  if (dt <= 0) return { ...current };
  const moving = desired.x !== 0 || desired.z !== 0;
  const k = moving ? cfg.accel : cfg.decel;
  const t = 1 - Math.exp(-k * dt);
  return {
    x: current.x + (desired.x - current.x) * t,
    z: current.z + (desired.z - current.z) * t,
  };
}

/** Advance a position by a velocity. Returns the new position and the scalar
 *  distance travelled, which is what drives head bob. */
export function integrate(
  position: Vec2,
  velocity: Vec2,
  dt: number,
): { position: Vec2; distance: number } {
  const dx = velocity.x * dt;
  const dz = velocity.z * dt;
  return {
    position: { x: position.x + dx, z: position.z + dz },
    distance: Math.hypot(dx, dz),
  };
}

export function speedOf(v: Vec2): number {
  return Math.hypot(v.x, v.z);
}
