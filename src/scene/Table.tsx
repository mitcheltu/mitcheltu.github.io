'use client';
import { useEffect, useMemo, type ReactNode } from 'react';
import { flat, PALETTE } from './lowPoly';

// The chess table: an octagonal wooden top on a pedestal, with two stumps to
// sit on. The top surface is at exactly `height` world units; anything passed
// as children is mounted on it.
export const TABLE_HEIGHT = 1.0;

export function Table({ height = TABLE_HEIGHT, children }: { height?: number; children?: ReactNode }) {
  const wood = useMemo(() => flat(PALETTE.wood), []);
  const dark = useMemo(() => flat(PALETTE.woodDark), []);
  useEffect(() => () => { wood.dispose(); dark.dispose(); }, [wood, dark]);
  const top = 0.12;
  return (
    <group>
      <mesh material={wood} position={[0, height - top / 2, 0]} rotation={[0, Math.PI / 8, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.08, 1.02, top, 8]} />
      </mesh>
      <mesh material={dark} position={[0, (height - top) / 2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.16, 0.26, height - top, 6]} />
      </mesh>
      <mesh material={dark} position={[0, 0.06, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.6, 0.7, 0.12, 8]} />
      </mesh>
      {[1.55, -1.55].map((z) => (
        <mesh key={z} material={wood} position={[0, 0.27, z]} castShadow receiveShadow>
          <cylinderGeometry args={[0.42, 0.48, 0.54, 8]} />
        </mesh>
      ))}
      <group position={[0, height, 0]}>{children}</group>
    </group>
  );
}
