'use client';

import { ContactShadows, OrbitControls } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { useState } from 'react';
import { CarModel } from './CarModel';

/**
 * Drag to orbit the car; it turns slowly on its own until touched. Zoom is
 * off so the page never captures the scroll wheel. Loaded only when the car's
 * panel is shown (next/dynamic), so three.js never weighs on the home page.
 */
export default function CarViewer() {
  const [reduced] = useState(() => typeof window !== 'undefined' && (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false));
  return (
    <div className="ph-car" onPointerDown={(e) => e.stopPropagation()}>
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [66, 44, 62], fov: 30, near: 1, far: 400 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        frameloop={reduced ? 'demand' : 'always'}
        aria-label="3D model of the LiDAR RC car. Drag to turn it."
      >
        <hemisphereLight args={['#ffffff', '#8a8a8a', 1.6]} />
        <directionalLight position={[30, 50, 20]} intensity={1.8} />
        <directionalLight position={[-30, 20, -30]} intensity={0.6} />
        <group position={[-7, 0, 0]}>
          <CarModel animate={!reduced} />
        </group>
        <ContactShadows position={[0, 0, 0]} scale={70} blur={2.2} opacity={0.42} far={20} resolution={512} color="#000" />
        <OrbitControls target={[0, 9, 0]} enableZoom={false} enablePan={false} autoRotate={!reduced} autoRotateSpeed={1.1} minPolarAngle={0.35} maxPolarAngle={1.45} />
      </Canvas>
      <ul className="ph-car-key" aria-label="Parts">
        <li>iPhone 12 Pro Max · LiDAR</li>
        <li>ESP32 + 2× TB6612</li>
        <li>4× TT motor · 2× 18650</li>
      </ul>
    </div>
  );
}
