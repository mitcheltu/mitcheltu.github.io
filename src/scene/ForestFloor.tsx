'use client';
import { useMemo } from 'react';
import { groundHeight } from './player/terrain';
import { distanceToPaths } from './forestPaths';
import { isOnTrack } from './treeLayout';
import { CHESS, POND, SPAWN } from './worldLayout';
import { ForestInstances, type PlantPlacement } from './ForestInstances';
import { asset } from '@/lib/asset';

function makeRandom() {
  let seed = 8174;
  return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
}

/** Seeded clustered planting with an open central glade and accessible landmarks. */
export function ForestFloor() {
  const { ferns, shrubs } = useMemo(() => {
    const ferns: PlantPlacement[] = [], shrubs: PlantPlacement[] = [];
    const random = makeRandom();
    for (let i = 0; i < 3600; i++) {
      const angle = random() * Math.PI * 2, radius = Math.sqrt(random()) * 111;
      const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
      const clearing = Math.hypot(x - CHESS.x, z - CHESS.z);
      if (distanceToPaths(x, z) < 1.5 || clearing < 9.5 + Math.sin(angle * 5) * .6 || isOnTrack(x, z, 3) || Math.hypot(x - POND.x, z - POND.z) < 4 || Math.hypot(x - SPAWN.x, z - SPAWN.z) < 1.6) continue;
      const point = { x, z, y: groundHeight(x, z), scale: .65 + random() * .8, rotation: random() * Math.PI * 2 };
      if (i % 18 === 0) shrubs.push(point); else ferns.push(point);
    }
    return { ferns, shrubs };
  }, []);
  return <group data-understory>
    <ForestInstances url={asset('/models/forest/fern_02/fern_02.gltf')} placements={ferns} height={.65} maxDistance={24} padding={4} meshLimit={2} />
    <ForestInstances url={asset('/models/forest/shrub_01/shrub_01-detail.glb')} placements={shrubs} height={1.1} maxDistance={28} padding={4} />
  </group>;
}
