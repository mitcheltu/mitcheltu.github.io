'use client';
import { Board } from './Board';
import { Pieces } from './Pieces';
import { CinematicCamera } from './CinematicCamera';
import { startPosition } from '@/lib/startPosition';

export function Scene() {
  return (
    <>
      <ambientLight intensity={0.5} />
      <directionalLight position={[5, 8, 5]} intensity={1.1} castShadow />
      <Board />
      <Pieces pieces={startPosition} />
      <CinematicCamera />
    </>
  );
}
