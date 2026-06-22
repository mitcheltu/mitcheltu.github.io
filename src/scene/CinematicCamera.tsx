'use client';
import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CameraControls } from '@react-three/drei';
import CameraControlsImpl from 'camera-controls';
import * as THREE from 'three';
import { useExperience } from '@/state/experienceStore';
import { getOpening } from '@/data/openings';
import { squareToWorld } from '@/lib/coords';

// Scripted camera poses as [posX, posY, posZ, targetX, targetY, targetZ].
type Pose = [number, number, number, number, number, number];

// Distant, low three-quarter establishing shot of the whole set.
const INTRO_POSE: Pose = [11, 6, 13, 0, 0, 0];
// Settled top-down-ish view from White's side (White's pieces sit at -Z).
const IDLE_POSE: Pose = [0, 9, -7.5, 0, 0, 0.5];
// Height we frame a piece around (roughly mid-piece).
const PIECE_FRAME_Y = 0.5;
// Default opening reveal roll (degrees, to the right). Keyframes may override.
const DEFAULT_OPENING_ROLL = 90;
// Stage 1 (upright, "from the side of the board") sits this much farther out
// than the final close-up.
const SIDE_DISTANCE_FACTOR = 2.2;

const WORLD_UP = new THREE.Vector3(0, 1, 0);

/** Convert an opening's spherical keyframe (around its hero square) to a Pose. */
function poseFromKeyframe(targetSquare: string, azimuthDeg: number, polarDeg: number, distance: number): Pose {
  const t = squareToWorld(targetSquare);
  const az = THREE.MathUtils.degToRad(azimuthDeg);
  const pol = THREE.MathUtils.degToRad(polarDeg);
  const sinPol = Math.sin(pol);
  return [
    t.x + distance * sinPol * Math.sin(az),
    PIECE_FRAME_Y + distance * Math.cos(pol),
    t.z + distance * sinPol * Math.cos(az),
    t.x,
    PIECE_FRAME_Y,
    t.z,
  ];
}

export function CinematicCamera() {
  const controls = useRef<CameraControls>(null);
  const phase = useExperience((s) => s.phase);
  const selectedOpeningId = useExperience((s) => s.selectedOpeningId);

  const didIntro = useRef(false);
  const runId = useRef(0);
  const rollCurrent = useRef(0); // radians, animated
  const rollTarget = useRef(0);

  // Per-frame scratch vectors (avoid allocations in the loop).
  const scratch = useRef({
    pos: new THREE.Vector3(),
    tgt: new THREE.Vector3(),
    dir: new THREE.Vector3(),
    up: new THREE.Vector3(),
  });

  // Lock out all user camera input — the camera is director-controlled only.
  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const NONE = CameraControlsImpl.ACTION.NONE;
    c.mouseButtons.left = NONE;
    c.mouseButtons.middle = NONE;
    c.mouseButtons.right = NONE;
    c.mouseButtons.wheel = NONE;
    c.touches.one = NONE;
    c.touches.two = NONE;
    c.touches.three = NONE;
    c.smoothTime = 0.6;
  }, []);

  // Animate the camera roll toward its target each frame, tracking the (moving)
  // view direction so the image rotates exactly about the view axis.
  useFrame((_, dt) => {
    const c = controls.current;
    if (!c) return;
    const target = rollTarget.current;
    const cur = rollCurrent.current;
    const s = scratch.current;

    if (Math.abs(target - cur) < 1e-4) {
      if (Math.abs(target) < 1e-4) {
        if (cur !== 0) {
          rollCurrent.current = 0;
          c.camera.up.copy(WORLD_UP);
          c.updateCameraUp();
        }
        return; // settled upright — leave the up-vector alone
      }
      rollCurrent.current = target;
    } else {
      rollCurrent.current = cur + (target - cur) * (1 - Math.exp(-dt * 6));
    }

    c.getPosition(s.pos);
    c.getTarget(s.tgt);
    s.dir.subVectors(s.tgt, s.pos).normalize();
    s.up.copy(WORLD_UP).applyAxisAngle(s.dir, rollCurrent.current);
    c.camera.up.copy(s.up);
    c.updateCameraUp();
  });

  // INTRO / IDLE: upright scripted poses.
  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    if (phase === 'INTRO') {
      rollTarget.current = 0;
      c.setLookAt(...INTRO_POSE, didIntro.current);
      didIntro.current = true;
    } else if (phase === 'IDLE') {
      rollTarget.current = 0;
      c.setLookAt(...IDLE_POSE, true);
    }
  }, [phase]);

  // Opening reveal: from the side of the board, then roll 90° + zoom in.
  useEffect(() => {
    runId.current += 1;
    const myRun = runId.current;
    const c = controls.current;
    if (!c || !selectedOpeningId) return;

    const { camera } = getOpening(selectedOpeningId);
    const side = poseFromKeyframe(
      camera.targetSquare, camera.azimuthDeg, camera.polarDeg, camera.distance * SIDE_DISTANCE_FACTOR,
    );
    const close = poseFromKeyframe(
      camera.targetSquare, camera.azimuthDeg, camera.polarDeg, camera.distance,
    );
    const rollRad = THREE.MathUtils.degToRad(camera.roll ?? DEFAULT_OPENING_ROLL);

    (async () => {
      // Stage 1: settle upright at the side of the board.
      rollTarget.current = 0;
      await c.setLookAt(...side, true);
      if (myRun !== runId.current) return;
      // Stage 2: roll to the right and zoom into the piece.
      rollTarget.current = rollRad;
      await c.setLookAt(...close, true);
      if (myRun !== runId.current) return;
      if (useExperience.getState().phase === 'PLAYING_OPENING') {
        useExperience.getState().finishCinematic();
      }
    })();
  }, [selectedOpeningId]);

  return <CameraControls ref={controls} makeDefault />;
}
