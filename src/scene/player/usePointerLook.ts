'use client';
import { useEffect, useRef } from 'react';

/**
 * Mouse look, owning yaw and pitch directly.
 *
 * This replaces drei's PointerLockControls, and the reason is a real bug it
 * caused rather than a preference.
 *
 * PointerLockControls stores no rotation of its own: each mouse move it reads
 * `camera.quaternion` back, decomposes it into a YXZ euler, adds the mouse
 * delta, and recomposes. That round-trip is only lossless while the camera has
 * no roll. Head bob writes a small roll into `camera.rotation.z`, and once yaw
 * passes certain angles the YXZ decomposition of a rolled quaternion resolves
 * to a flipped pitch — so turning around tipped the whole view upside down.
 *
 * Holding yaw and pitch here means nothing is ever read back off the camera,
 * and roll can be applied freely because it is composed last, every frame, from
 * values we control.
 */

const SENSITIVITY = 0.0022;
/** Just shy of straight up/down; exactly ±90° is gimbal lock. */
const PITCH_LIMIT = Math.PI / 2 - 0.001;

export interface LookState {
  yaw: number;
  pitch: number;
}

export function usePointerLook(
  element: HTMLElement | null,
  enabled: boolean,
) {
  const look = useRef<LookState>({ yaw: 0, pitch: 0 });
  const locked = useRef(false);

  useEffect(() => {
    if (!element || !enabled) return;

    const onMove = (e: MouseEvent) => {
      if (!locked.current) return;
      const l = look.current;
      // Yaw decreases as the mouse moves right, matching three.js convention
      // where -Z is forward.
      l.yaw -= e.movementX * SENSITIVITY;
      l.pitch -= e.movementY * SENSITIVITY;
      l.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, l.pitch));
    };

    const onLockChange = () => {
      locked.current = document.pointerLockElement === element;
    };

    const onClick = () => {
      if (document.pointerLockElement !== element) {
        // Chrome rejects a re-lock within ~1s of an Escape unlock and rejects
        // the returned promise; there is nothing useful to do but ignore it.
        void Promise.resolve(element.requestPointerLock()).catch(() => {});
      }
    };

    element.addEventListener('click', onClick);
    document.addEventListener('mousemove', onMove);
    document.addEventListener('pointerlockchange', onLockChange);

    return () => {
      element.removeEventListener('click', onClick);
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('pointerlockchange', onLockChange);
      locked.current = false;
    };
  }, [element, enabled]);

  // Release the mouse the moment control is taken away, so sitting down at the
  // chess board hands the cursor back without the player pressing Escape.
  useEffect(() => {
    if (enabled) return;
    if (typeof document !== 'undefined' && document.pointerLockElement) {
      document.exitPointerLock();
    }
  }, [enabled]);

  return look;
}
