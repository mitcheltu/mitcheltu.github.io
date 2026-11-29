'use client';
import { useEffect, useMemo } from 'react';
import { flat, PALETTE, seeded } from './lowPoly';
import { WATER_Y } from './player/terrain';

/** Small far-off islands with snow-capped peaks, and puffy faceted clouds in the daytime half of the sky. */
export function Mountains() {
  const { islands, clouds, materials } = useMemo(() => {
    const r = seeded(77);
    const materials = {
      grass: flat('#8fc165'),
      rock: flat('#9fb8a8'),
      snow: flat('#f4f8fb'),
      pine: flat(PALETTE.pine[1]),
      cloud: flat('#ffffff', { roughness: 1, emissive: '#ffffff', emissiveIntensity: 0.25, fog: false }),
    };
    const islands = [[-260, -190, 1], [280, -150, 0.8], [-90, -330, 1.3], [210, 270, 0.9], [-320, 100, 1.1], [70, 350, 1.2], [350, 70, 0.7]].map(([x, z, s]) => ({
      x, z, s, trees: Array.from({ length: 6 }, () => [(r() - 0.5) * 32 * s, (r() - 0.5) * 32 * s] as [number, number]), turn: r() * 6,
    }));
    // Clouds only where the sun is (the east, +X); the night half is clear for the stars.
    const clouds = Array.from({ length: 14 }, () => ({
      x: 60 + r() * 300, y: 55 + r() * 40, z: (r() - 0.5) * 640, turn: r() * 6,
      puffs: Array.from({ length: 4 }, (_, b) => ({ x: b * 6 + (r() - 0.5) * 4, y: (r() - 0.5) * 3, z: (r() - 0.5) * 4, s: 4 + r() * 4 })),
    }));
    return { islands, clouds, materials };
  }, []);
  useEffect(() => () => Object.values(materials).forEach((m) => m.dispose()), [materials]);

  return (
    <group data-distant>
      {islands.map((isl, i) => (
        <group key={i} position={[isl.x, WATER_Y, isl.z]} rotation={[0, isl.turn, 0]}>
          <mesh material={materials.grass} position={[0, 0, 0]}><cylinderGeometry args={[22 * isl.s, 20 * isl.s, 4, 9]} /></mesh>
          <mesh material={materials.rock} position={[0, 17 * isl.s, 0]}><coneGeometry args={[20 * isl.s, 34 * isl.s, 6]} /></mesh>
          <mesh material={materials.snow} position={[0, 28.5 * isl.s, 0]}><coneGeometry args={[7 * isl.s, 12 * isl.s, 6]} /></mesh>
          {isl.trees.map(([x, z], k) => <mesh key={k} material={materials.pine} position={[x, 5.5, z]}><coneGeometry args={[2.4, 7, 6]} /></mesh>)}
        </group>
      ))}
      {clouds.map((c, i) => (
        <group key={i} position={[c.x, c.y, c.z]} rotation={[0, c.turn, 0]}>
          {c.puffs.map((p, k) => <mesh key={k} material={materials.cloud} position={[p.x, p.y, p.z]} scale={[p.s, p.s * 0.6, p.s]}><icosahedronGeometry args={[1, 1]} /></mesh>)}
        </group>
      ))}
    </group>
  );
}
