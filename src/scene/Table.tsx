'use client';
import { useMemo, type ReactNode } from 'react';
import { useGLTF } from '@react-three/drei';
import { MODEL } from '@/lib/loaders';
import { normalizeObject } from './modelNormalize';

// Shared low-poly wood table used under both the projects book and the chess
// set. Normalized by height so the top surface lands at exactly `height` world
// units (legs on the ground at y=0), regardless of the model's native units.
// Anything passed as children is mounted on the table top.
export const TABLE_HEIGHT = 1.0;

export function Table({
  height = TABLE_HEIGHT,
  children,
}: {
  height?: number;
  children?: ReactNode;
}) {
  const { scene } = useGLTF(MODEL.table);
  const model = useMemo(() => {
    const m = normalizeObject(scene.clone(true), { targetHeight: height, anchor: 'base' });
    m.traverse((o) => {
      o.castShadow = true;
      o.receiveShadow = true;
    });
    return m;
  }, [scene, height]);

  return (
    <group>
      <primitive object={model} />
      <group position={[0, height, 0]}>{children}</group>
    </group>
  );
}

useGLTF.preload(MODEL.table);
