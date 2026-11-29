'use client';
import { useMemo } from 'react';
import * as THREE from 'three';
import { FOREST_PATHS, LANTERNS } from './forestPaths';
import { CHESS } from './worldLayout';
import { groundHeight } from './player/terrain';
import { ForestInstances, type InstancePart, type PlantPlacement } from './ForestInstances';
import { flat, lanternFrame, lanternLamp, PALETTE, seeded } from './lowPoly';

/** The table stands in an open clearing where the paths meet: no stones or posts in the way. */
const nearTable = (x: number, z: number, r: number) => Math.hypot(x - CHESS.x, z - CHESS.z) < r;

/** The paths: pairs of flat hexagon stepping stones, with a lantern post at each bend. */
export function LanternPaths() {
  const stones = useMemo(() => {
    const r = seeded(31), out: PlantPlacement[] = [];
    for (const path of FOREST_PATHS) for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i], len = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / len, nz = (b.x - a.x) / len;
      for (let d = 0.5; d < len; d += 1.05) {
        for (const side of [-0.55, 0.55]) {
          const t = d / len, off = side + (r() - 0.5) * 0.3;
          const x = a.x + (b.x - a.x) * t + nx * off, z = a.z + (b.z - a.z) * t + nz * off;
          if (nearTable(x, z, 2.6)) continue;
          out.push({ x, z, y: groundHeight(x, z) + 0.03, scale: 0.36 + r() * 0.12, rotation: r() * 6, color: new THREE.Color(PALETTE.stone).offsetHSL(0, 0, (r() - 0.5) * 0.06) });
        }
      }
    }
    return out;
  }, []);
  const posts = useMemo<PlantPlacement[]>(() => LANTERNS.filter((p) => !nearTable(p.x, p.z, 3.5)).map((p, i) => ({ x: p.x, z: p.z, y: groundHeight(p.x, p.z), scale: 1, rotation: i * 0.7 })), []);
  const stoneParts = useMemo<InstancePart[]>(() => [{ geometry: new THREE.CylinderGeometry(1, 1, 0.12, 6), material: flat('#ffffff'), tinted: true }], []);
  const postParts = useMemo<InstancePart[]>(() => [
    { geometry: lanternFrame(), material: flat('#4a3a30') },
    { geometry: lanternLamp(), material: flat('#ffe2a0', { emissive: '#ffc46a', emissiveIntensity: 0.6 }) },
  ], []);
  return (
    <group data-lantern-paths>
      <ForestInstances parts={stoneParts} placements={stones} />
      <ForestInstances parts={postParts} placements={posts} castShadow />
    </group>
  );
}
