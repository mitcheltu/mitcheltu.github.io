'use client';
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useExperience, isFocused } from '@/state/experienceStore';
import { useMatch } from '@/state/matchStore';
import { useDash } from '@/state/dashStore';
import { chessPose, MAIL_POSE, POND_POSE, trackEye, TRACK_YAW, type Pose } from './cameraPoses';
import { bobAt, DEFAULT_BOB } from './player/headBob';
import { composeLook } from './player/orientation';
import { TRACK_LENGTH } from '@/lib/dash';

// Camera for the moments the player is not walking.
//
// Two different jobs, because two different things are happening:
//
//   * At the board or the pond, the camera becomes a *framing*. It eases into a
//     fixed pose so sitting down reads as leaning in rather than teleporting.
//   * On the track, the camera stays *first person* and rides the runner, with
//     head bob and a field-of-view kick that grows with speed. Speed only feels
//     like speed from inside your own head.
//
// The camera comes from the frame state rather than from useThree, because
// driving it imperatively is the point and the React Compiler rules — correctly
// — do not want a hook's return value mutated.

const EASE = 4.5;
/** Extra FOV at full sprint on the track. Larger than the walking kick: this is
 *  the main thing selling velocity once the ground blurs past. */
const RUN_FOV_KICK = 16;

export function SeatedCamera() {
  const phase = useExperience((s) => s.phase);
  const playerColor = useMatch((s) => s.playerColor);
  const playing = useMatch((s) => s.stage !== 'SETUP');

  const target = useRef(new THREE.Vector3());
  const look = useRef(new THREE.Vector3());
  const baseFov = useRef(0);
  const runEuler = useRef(new THREE.Euler());

  useFrame((state, rawDelta) => {
    const camera = state.camera as THREE.PerspectiveCamera;
    if (baseFov.current === 0) baseFov.current = camera.fov;

    if (!isFocused(phase)) {
      // Player recomposes position and rotation from its own yaw/pitch every
      // frame, so there is nothing to restore here — but the FOV is shared.
      if (Math.abs(camera.fov - baseFov.current) > 0.01) {
        camera.fov = baseFov.current;
        camera.updateProjectionMatrix();
      }
      return;
    }

    const dt = Math.min(rawDelta, 0.1);

    if (phase === 'FOCUS_TRACK') {
      const run = useDash.getState().run;
      const eye = trackEye(run.distance / TRACK_LENGTH);
      // Bob is phased by ground covered, exactly as when walking, so a fast run
      // has a faster cadence rather than a bigger wobble.
      const bob = bobAt(run.distance, run.speed, DEFAULT_BOB);

      camera.position.set(eye.x, eye.y + bob.y, eye.z);
      camera.rotation.copy(composeLook(TRACK_YAW, 0, bob.roll, runEuler.current));

      const kick =
        RUN_FOV_KICK * Math.min(1, run.speed / DEFAULT_BOB.fovReferenceSpeed);
      const targetFov = baseFov.current + kick;
      camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-6 * dt));
      camera.updateProjectionMatrix();
      return;
    }

    const pose: Pose = phase === 'FOCUS_POND' ? POND_POSE : phase === 'FOCUS_MAIL' ? MAIL_POSE : chessPose(playerColor, playing);

    target.current.set(pose[0], pose[1], pose[2]);
    look.current.set(pose[3], pose[4], pose[5]);

    const t = 1 - Math.exp(-EASE * dt);
    camera.position.lerp(target.current, t);
    camera.rotation.z = 0;
    camera.lookAt(look.current);
  });

  return null;
}
