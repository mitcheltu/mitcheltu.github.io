'use client';
import { useMemo } from 'react';
import * as THREE from 'three';
import { generateTrees } from './treeLayout';
import { ForestInstances, type InstancePart, type PlantPlacement } from './ForestInstances';
import { flat, PALETTE, pineCrown, pineTrunk, roundCrown, roundTrunk } from './lowPoly';

const PINE_H = 5.2;
const ROUND_H = 3.6;

/** Cone pines (two cuts) and blobby round trees, in groves, all instanced. */
export function Trees() {
  const trees = useMemo(() => generateTrees(), []);
  const kinds = useMemo(() => {
    const crown = () => flat('#ffffff');
    const trunk = flat(PALETTE.trunk);
    const parts: InstancePart[][] = [
      [{ geometry: pineTrunk(PINE_H), material: trunk }, { geometry: pineCrown(PINE_H, 0), material: crown(), tinted: true }],
      [{ geometry: pineTrunk(PINE_H), material: trunk.clone() }, { geometry: pineCrown(PINE_H, 1), material: crown(), tinted: true }],
      [{ geometry: roundTrunk(ROUND_H), material: trunk.clone() }, { geometry: roundCrown(ROUND_H), material: crown(), tinted: true }],
    ];
    const placements: PlantPlacement[][] = [[], [], []];
    trees.forEach((t, i) => {
      const palette = t.variant === 2 ? PALETTE.round : PALETTE.pine;
      const color = new THREE.Color(palette[(i * 7 + t.variant) % palette.length]).offsetHSL(0, 0, ((i * 13) % 9) / 200 - 0.02);
      placements[t.variant].push({ x: t.x, y: t.y, z: t.z, scale: t.scale * (t.variant === 2 ? 0.95 : 0.9), rotation: t.rotation, color });
    });
    return parts.map((p, i) => ({ parts: p, placements: placements[i] }));
  }, [trees]);
  return (
    <group data-trees>
      {kinds.map((k, i) => k.placements.length > 0 && <ForestInstances key={i} parts={k.parts} placements={k.placements} castShadow />)}
    </group>
  );
}
