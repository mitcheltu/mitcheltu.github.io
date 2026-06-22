'use client';
import { useEffect, useRef } from 'react';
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
  const finishCinematic = useExperience((s) => s.finishCinematic);
  const didIntro = useRef(false);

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
    c.smoothTime = 0.9;
  }, []);

  // Drive the camera to the pose for the current phase.
  useEffect(() => {
    const c = controls.current;
    if (!c) return;

    if (phase === 'INTRO') {
      // Snap to the establishing shot on first mount, no transition.
      c.setLookAt(...INTRO_POSE, didIntro.current);
      didIntro.current = true;
      return;
    }
    if (phase === 'IDLE') {
      c.setLookAt(...IDLE_POSE, true);
      return;
    }
    if (selectedOpeningId) {
      const { camera } = getOpening(selectedOpeningId);
      const pose = poseFromKeyframe(
        camera.targetSquare, camera.azimuthDeg, camera.polarDeg, camera.distance,
      );
      const settled = c.setLookAt(...pose, true);
      if (phase === 'PLAYING_OPENING') settled.then(() => finishCinematic());
    }
  }, [phase, selectedOpeningId, finishCinematic]);

  return <CameraControls ref={controls} makeDefault />;
}
