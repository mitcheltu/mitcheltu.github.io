'use client';
import { Canvas } from '@react-three/fiber';
import { Suspense } from 'react';
import { Scene } from './Scene';

export function Stage() {
  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      camera={{ position: [0, 7, 9], fov: 45 }}
      style={{ position: 'fixed', inset: 0 }}
    >
      <Suspense fallback={null}>
        <Scene />
      </Suspense>
    </Canvas>
  );
}
