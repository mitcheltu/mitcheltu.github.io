'use client';
import { useMemo } from 'react';
import * as THREE from 'three';
import { beachDepth, groundHeight, WORLD_RADIUS } from './player/terrain';
import { distanceToPaths } from './forestPaths';
import { CHESS, DOOR_ISLAND, MAILBOX, POND, POND_RADIUS, SPAWN } from './worldLayout';
import { ForestInstances, type InstancePart, type PlantPlacement } from './ForestInstances';
import { flat, grassTuft, PALETTE, rockGeometry, seeded } from './lowPoly';

/** Phones and small screens get a lighter meadow. */
const lite = () => typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 720);

/** Kept clear of grass: the paths, the pond, the beach, the door's doorway and most of the clearing. */
function bare(x: number, z: number, r: () => number): boolean {
  if (distanceToPaths(x, z) < 1.3 || beachDepth(x, z) > -0.6) return true;
  if (Math.hypot(x - POND.x, z - POND.z) < POND_RADIUS + 0.7) return true;
  if (Math.abs(x - DOOR_ISLAND.x) < 1.4 && Math.abs(z - DOOR_ISLAND.z) < 1.2) return true;
  if (Math.hypot(x - MAILBOX.x, z - MAILBOX.z) < 0.6) return true;
  const fromTable = Math.hypot(x - CHESS.x, z - CHESS.z);
  if (fromTable < 2.2) return true;
  return fromTable < 6 && r() < 0.7;
}

/**
 * A rock bedded into the ground rather than balanced on it: its middle sits a
 * third of its height below the surface, and it barely tilts, so no edge of it
 * ever lifts clear.
 */
function bedded(x: number, z: number, s: number, stretch: number, r: () => number, color: THREE.ColorRepresentation): PlantPlacement {
  return { x, z, y: groundHeight(x, z) - s * stretch * 0.32, scale: s, stretch, rotation: r() * 6, tiltX: (r() - 0.5) * 0.25, tiltZ: (r() - 0.5) * 0.25, color };
}

/** Fluffy grass everywhere inland, flowers on stems, rocks in the grass and on the beach. */
export function ForestFloor() {
  const { grass, flowers, rocks } = useMemo(() => {
    const r = seeded(8174), few = lite();
    const pick = <T,>(a: readonly T[]) => a[(r() * a.length) | 0];
    const grass: PlantPlacement[] = [], flowers: PlantPlacement[] = [], rocks: PlantPlacement[] = [];
    // Dense round the places you walk, a little lighter towards the beach.
    const zones = [{ inner: 0, outer: 30, count: few ? 6000 : 20000 }, { inner: 30, outer: WORLD_RADIUS, count: few ? 4000 : 14000 }];
    for (const zone of zones) {
      for (let n = 0, tries = 0; n < zone.count && tries < zone.count * 4; tries++) {
        const a = r() * Math.PI * 2, rad = Math.sqrt(zone.inner ** 2 + r() * (zone.outer ** 2 - zone.inner ** 2));
        const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
        if (bare(x, z, r)) continue;
        const big = 0.7 + r() * 0.45;
        grass.push({
          x, z, y: groundHeight(x, z) - 0.02, scale: big * 1.25, stretch: 0.75 + r() * 0.35, rotation: r() * Math.PI * 2,
          tiltX: (r() - 0.5) * 0.16, tiltZ: (r() - 0.5) * 0.16,
          color: new THREE.Color(pick(PALETTE.grass)).offsetHSL(0, 0, (r() - 0.5) * 0.08),
        });
        n++;
      }
    }
    for (let n = 0, tries = 0; n < (few ? 500 : 1400) && tries < 9000; tries++) {
      const a = r() * Math.PI * 2, rad = Math.sqrt(r()) * WORLD_RADIUS, x = Math.cos(a) * rad, z = Math.sin(a) * rad;
      if (bare(x, z, () => 1) || Math.hypot(x - CHESS.x, z - CHESS.z) < 3) continue;
      flowers.push({ x, z, y: groundHeight(x, z) - 0.02, scale: 0.8 + r() * 0.5, rotation: r() * 6, color: pick(PALETTE.flowers) });
      n++;
    }
    // Rocks in the grass, more on the beach.
    for (let n = 0, tries = 0; n < 60 && tries < 2000; tries++) {
      const a = r() * Math.PI * 2, rad = 8 + r() * (WORLD_RADIUS - 8), x = Math.cos(a) * rad, z = Math.sin(a) * rad;
      const s = beachDepth(x, z);
      if (s > 7 || distanceToPaths(x, z) < 2 || Math.hypot(x - POND.x, z - POND.z) < POND_RADIUS + 2 || Math.hypot(x - SPAWN.x, z - SPAWN.z) < 3) continue;
      if (Math.hypot(x - DOOR_ISLAND.x, z - DOOR_ISLAND.z) < 3) continue;
      const size = s > 0 ? 0.5 + r() * 1.3 : 0.3 + r() * 0.7;
      rocks.push(bedded(x, z, size, 0.55 + r() * 0.3, r, pick(PALETTE.rock)));
      n++;
    }
    // A ring of stones round the pond.
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * Math.PI * 2 + (r() - 0.5) * 0.15, rr = POND_RADIUS + 0.25 + r() * 0.25;
      rocks.push(bedded(POND.x + Math.cos(a) * rr, POND.z + Math.sin(a) * rr, 0.28 + r() * 0.28, 0.6, r, pick(PALETTE.rock)));
    }
    return { grass, flowers, rocks };
  }, []);

  const grassParts = useMemo<InstancePart[]>(() => [{ geometry: grassTuft(), material: flat('#ffffff', { vertexColors: true, roughness: 1 }), tinted: true }], []);
  const flowerParts = useMemo<InstancePart[]>(() => [
    { geometry: new THREE.CylinderGeometry(0.012, 0.018, 0.34, 4).translate(0, 0.17, 0), material: flat(PALETTE.grass[2]) },
    { geometry: new THREE.IcosahedronGeometry(0.075, 0).translate(0, 0.36, 0), material: flat('#ffffff'), tinted: true },
  ], []);
  const rockParts = useMemo<InstancePart[]>(() => [{ geometry: rockGeometry(), material: flat('#ffffff'), tinted: true }], []);

  return (
    <group data-understory>
      <ForestInstances parts={grassParts} placements={grass} maxDistance={58} />
      <ForestInstances parts={flowerParts} placements={flowers} maxDistance={46} />
      <ForestInstances parts={rockParts} placements={rocks} castShadow />
    </group>
  );
}
