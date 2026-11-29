import { CHESS, DOOR_ISLAND, POND, SPAWN, type Spot } from './worldLayout';

export const FOREST_PATHS: Spot[][] = [
  [SPAWN, { x: -18, z: 23 }, { x: -12, z: 17 }, { x: -8, z: 8 }, { x: -4, z: 3 }, CHESS],
  [CHESS, { x: -6, z: 0 }, { x: -10, z: 4 }, { x: POND.x + 3.4, z: POND.z }],
  [CHESS, { x: 7, z: 2 }, { x: 13, z: 7.5 }, { x: DOOR_ISLAND.x, z: DOOR_ISLAND.z + 2.2 }],
];

export function distanceToPaths(x: number, z: number) {
  let nearest = Infinity;
  for (const path of FOREST_PATHS) for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const dx = b.x - a.x, dz = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    nearest = Math.min(nearest, Math.hypot(x - a.x - t * dx, z - a.z - t * dz));
  }
  return nearest;
}

export const LANTERNS = FOREST_PATHS.flatMap(path => path.slice(0, -1).map((p, i) => {
  const next = path[i + 1];
  const length = Math.hypot(next.x - p.x, next.z - p.z);
  return { x: p.x + (next.z - p.z) / length * 1.55, z: p.z - (next.x - p.x) / length * 1.55 };
}));

export const FOREST_RENDER_DISTANCE = 68;
