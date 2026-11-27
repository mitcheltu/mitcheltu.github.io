import * as THREE from 'three';

// Camera orientation, composed from values we own.
//
// Split out of Player so the composition can be tested directly — it is the
// site of a real bug that shipped, and a unit test is the only way to keep it
// from coming back.
//
// The bug: drei's PointerLockControls keeps no rotation state. Each mouse move
// it reads `camera.quaternion` back, decomposes it to a YXZ euler, adds the
// delta, and recomposes. That round-trip is only lossless while roll is zero.
// Head bob writes a roll, and past certain yaw angles the YXZ decomposition of
// a rolled quaternion resolves to a flipped pitch — so turning around tipped
// the view upside down.

/** Just shy of straight up/down; exactly ±90° pitch is gimbal lock. */
export const PITCH_LIMIT = Math.PI / 2 - 0.001;

export function clampPitch(pitch: number): number {
  return Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, pitch));
}

/**
 * Build the camera's euler from yaw, pitch and bob roll.
 *
 * Order matters: YXZ applies yaw first, then pitch, then roll. Roll last means
 * it leans the *already-aimed* view, which is what a head tilt is. Any other
 * order would let roll rotate the aiming axes and drag the look direction with
 * it.
 */
export function composeLook(
  yaw: number,
  pitch: number,
  roll: number,
  target = new THREE.Euler(),
): THREE.Euler {
  target.set(clampPitch(pitch), yaw, roll, 'YXZ');
  return target;
}

/** Unit forward vector for an orientation — where the player is looking. */
export function forwardVector(
  euler: THREE.Euler,
  target = new THREE.Vector3(),
): THREE.Vector3 {
  return target.set(0, 0, -1).applyEuler(euler);
}

/** Unit up vector for an orientation — which way is up for the player's head. */
export function upVector(
  euler: THREE.Euler,
  target = new THREE.Vector3(),
): THREE.Vector3 {
  return target.set(0, 1, 0).applyEuler(euler);
}
