'use client';
import { Board } from './Board';
import { Pieces } from './Pieces';
import { CinematicCamera } from './CinematicCamera';
import { Scenery } from './Scenery';
import { startPosition } from '@/lib/startPosition';

export function Scene() {
  return (
    <>
      <Scenery />
      <ambientLight intensity={0.35} />
      {/* Sun — aligned with the Sky's sunPosition for consistent shadows. */}
      <directionalLight
        position={[50, 80, 50]}
        intensity={1.3}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
        shadow-camera-near={0.5}
        shadow-camera-far={200}
      />
      <Board />
      <Pieces pieces={startPosition} />
      <CinematicCamera />
    </>
  );
}
