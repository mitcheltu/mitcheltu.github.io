'use client';
import { Scenery } from './Scenery';
import { Tables } from './Tables';
import { ChessStation } from './ChessStation';
import { CinematicCamera } from './CinematicCamera';
import { PostFX } from './PostFX';

export function Scene() {
  return (
    <>
      <Scenery />
      <ambientLight intensity={0.35} />
      <directionalLight
        position={[50, 80, 50]}
        intensity={1.3}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
        shadow-camera-near={0.5}
        shadow-camera-far={200}
      />
      <Tables />
      <ChessStation />
      <CinematicCamera />
      <PostFX />
    </>
  );
}
