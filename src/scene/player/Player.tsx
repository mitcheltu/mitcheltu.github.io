'use client';
import { useContext, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  DEFAULT_PHYSICS,
  desiredVelocity,
  integrate,
  speedOf,
  stepVelocity,
  type Vec2,
} from './playerPhysics';
import { bobAt, fovOffset, DEFAULT_BOB } from './headBob';
import {
  EYE_HEIGHT,
  clampToWorld,
  groundHeight,
  resolveColliders,
} from './terrain';
import { COLLIDERS, SPAWN, activeInteractable } from '../worldLayout';
import { crossDoor, DOOR_ISLAND, DOOR_WIDTH, PORTAL_TURN, turnVector } from '../stadiumLayout';
import { useDoor } from '@/state/doorStore';
import { MY_100M } from '@/data/sprint';
import { treeColliders } from '../treeLayout';
import { useKeyboard } from './useKeyboard';
import { usePointerLook } from './usePointerLook';
import { composeLook } from './orientation';
import { useExperience } from '@/state/experienceStore';
import { useWorldHud } from '@/state/worldHudStore';
import { recordStep } from '@/state/wornPathsClient';

import { WorldActivity } from '../WorldActivity';

const PLAYER_RADIUS = 0.34;

/**
 * The first-person camera rig.
 *
 * Deliberately thin: every decision — how velocity approaches its target, how
 * bob is phased, where the ground is, what is in reach — lives in a pure module
 * that can be tested without a renderer. This file only wires them to the clock
 * and the camera.
 *
 * Orientation is composed fresh every frame from yaw, pitch and bob roll in
 * that order (YXZ). Nothing is ever read back off the camera, which is what
 * keeps roll from corrupting the look direction — see usePointerLook.
 */
export function Player() {
  const domElement = useThree((s) => s.gl.domElement);
  const phase = useExperience((s) => s.phase);
  const focus = useExperience((s) => s.focus);
  const setPrompt = useWorldHud((s) => s.setPrompt);

  const { active, embedded } = useContext(WorldActivity);
  const walking = active && phase === 'EXPLORING';
  const input = useKeyboard(walking, embedded);
  const look = usePointerLook(domElement, walking);

  // Landmarks plus every tree trunk. Generated once — the forest is fixed.
  const colliders = useMemo(() => [...COLLIDERS, ...treeColliders()], []);
  // A shut door is solid across its doorway.
  const shut = useMemo(() => [...colliders, ...[-0.5, -0.17, 0.17, 0.5].map((f) => ({ x: DOOR_ISLAND.x + f * DOOR_WIDTH, z: DOOR_ISLAND.z, radius: 0.22 }))], [colliders]);

  const position = useRef<Vec2>({ ...SPAWN });
  const velocity = useRef<Vec2>({ x: 0, z: 0 });
  const distance = useRef(0);
  const baseFov = useRef(0);
  const placed = useRef(false);
  const arrival = useRef(0);
  /** How far the doorways have turned the player, on top of where the mouse points them. */
  const turned = useRef(0);
  const reducedMotion = useRef(false);
  // Reused so the per-frame composition allocates nothing.
  const lookEuler = useRef(new THREE.Euler());

  // Development only: put the player somewhere and look somewhere, for checking views by script.
  useEffect(() => {
    if (process.env.NODE_ENV !== 'development') return;
    const w = window as unknown as { __world?: unknown };
    w.__world = {
      teleport: (x: number, z: number, yaw = look.current.yaw, pitch = 0) => {
        position.current = { x, z };
        look.current.yaw = yaw;
        look.current.pitch = pitch;
        turned.current = 0;
        arrival.current = 99;
      },
      where: () => ({ ...position.current, yaw: look.current.yaw + turned.current }),
    };
    return () => { delete w.__world; };
  }, [look]);

  // E interacts with whatever is in reach.
  useEffect(() => {
    if (!walking) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'KeyE' || (embedded && !document.activeElement?.closest('[data-computer-desk]'))) return;
      const target = activeInteractable(position.current.x, position.current.z);
      if (!target) return;
      if (target.id === 'door') useDoor.getState().toggle();
      else if (target.id === 'video') window.open(MY_100M.url, '_blank', 'noopener,noreferrer');
      else focus(target.id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [walking, focus, embedded]);

  useFrame((state, rawDelta) => {
    const camera = state.camera as THREE.PerspectiveCamera;

    // Put the player on the ground before anything else, so the opening view is
    // the world rather than the inside of the hill.
    if (!placed.current) {
      placed.current = true;
      reducedMotion.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      camera.rotation.set(-1.35, 0, 0, 'YXZ');
      baseFov.current = camera.fov;
      camera.position.set(
        SPAWN.x,
        groundHeight(SPAWN.x, SPAWN.z) + EYE_HEIGHT,
        SPAWN.z,
      );
    }

    // A backgrounded tab returns a huge delta; without a clamp the player
    // teleports across the map on the first frame back.
    const dt = Math.min(rawDelta, 0.1);

    if (!walking) {
      setPrompt(null);
      return;
    }

    arrival.current += dt;
    const arrivalDuration = reducedMotion.current ? 0 : 3.8;
    const progress = arrivalDuration ? Math.min(1, arrival.current / arrivalDuration) : 1;
    const ease = progress * progress * (3 - 2 * progress);
    const { pitch } = look.current;
    const yaw0 = look.current.yaw + turned.current;
    const desired = desiredVelocity(input.current, yaw0, DEFAULT_PHYSICS);
    velocity.current = stepVelocity(velocity.current, desired, dt, DEFAULT_PHYSICS);

    const stepped = integrate(position.current, velocity.current, dt);
    const bounded = clampToWorld(stepped.position.x, stepped.position.z);
    let resolved = resolveColliders(
      bounded.x,
      bounded.z,
      PLAYER_RADIUS,
      useDoor.getState().open ? colliders : shut,
    );
    // Through the door: the same doorway, somewhere else. The view does not change.
    // Moved and turned to match, so you keep walking the way you were looking.
    const crossed = crossDoor(position.current, resolved, useDoor.getState().open);
    if (crossed) {
      resolved = crossed.to;
      turned.current += crossed.side === 'stadium' ? PORTAL_TURN : -PORTAL_TURN;
      velocity.current = turnVector(velocity.current, crossed.side);
    }
    position.current = resolved;
    distance.current += stepped.distance;

    const speed = speedOf(velocity.current);
    const bob = bobAt(distance.current, speed, DEFAULT_BOB);

    camera.position.set(
      resolved.x,
      groundHeight(resolved.x, resolved.z) + EYE_HEIGHT + bob.y,
      resolved.z,
    );
    // Composed fresh from state we own — never accumulated onto itself.
    // See orientation.ts for why the read-back this replaces flipped the view.
    const yaw = look.current.yaw + turned.current;
    camera.rotation.copy(composeLook(yaw, pitch - 1.35 * (1 - ease), bob.roll, lookEuler.current));

    const targetFov = baseFov.current + fovOffset(speed, DEFAULT_BOB);
    if (Math.abs(camera.fov - targetFov) > 0.01) {
      camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-8 * dt));
      camera.updateProjectionMatrix();
    }

    recordStep(resolved.x, resolved.z);

    const reachable = activeInteractable(resolved.x, resolved.z);
    setPrompt(reachable ? reachable.id : null);
  });

  return null;
}
