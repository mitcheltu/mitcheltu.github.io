'use client';
import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CameraControls } from '@react-three/drei';
import { useExperience } from '@/state/experienceStore';

export function CinematicCamera() {
  const controls = useRef<CameraControls>(null);
  const phase = useExperience((s) => s.phase);
  const { invalidate } = useThree();

  useFrame((_, dt) => {
    if (phase === 'IDLE' && controls.current) {
      controls.current.rotate(0.15 * dt, 0, false); // slow azimuth orbit
      invalidate();
    }
  });

  return (
    <CameraControls
      ref={controls}
      makeDefault
      minPolarAngle={0.3}
      maxPolarAngle={Math.PI / 2.2}
      minDistance={4}
      maxDistance={14}
    />
  );
}
