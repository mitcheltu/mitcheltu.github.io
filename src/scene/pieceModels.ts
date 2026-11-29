'use client';
import { useMemo } from 'react';
import * as THREE from 'three';
import { normalizeObject } from './modelNormalize';
import { flat } from './lowPoly';
import type { PieceType, PieceColor } from '@/lib/startPosition';

// Chunky low-poly pieces, built from a few faceted primitives and scaled to a
// target height per type (board units: one square = 1).
export const TARGET_HEIGHT: Record<PieceType, number> = {
  pawn: 0.58, knight: 0.8, bishop: 0.92, rook: 0.75, queen: 1.15, king: 1.27,
};
const COLOR: Record<PieceColor, string> = { white: '#faf7ef', black: '#3a3d42' };
const TYPES: PieceType[] = ['pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];

/** One piece in its own small units, standing at the origin, facing −Z. */
function buildShape(type: PieceType, m: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, y: number, rotX = 0, z = 0) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(0, y, z);
    mesh.rotation.x = rotX;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
  };
  const h = { pawn: 0.14, rook: 0.2, knight: 0.2, bishop: 0.24, queen: 0.3, king: 0.33 }[type];
  add(new THREE.CylinderGeometry(0.09, 0.105, 0.05, 8), 0.025);
  add(new THREE.CylinderGeometry(0.045, 0.08, h, 7), 0.05 + h / 2);
  const top = 0.05 + h;
  if (type === 'pawn') add(new THREE.IcosahedronGeometry(0.06, 0), top + 0.04);
  if (type === 'rook') add(new THREE.CylinderGeometry(0.075, 0.07, 0.08, 6), top + 0.04);
  if (type === 'knight') {
    add(new THREE.BoxGeometry(0.07, 0.13, 0.09), top + 0.05, -0.25);
    add(new THREE.BoxGeometry(0.06, 0.06, 0.1), top + 0.08, 0, -0.06); // snout
  }
  if (type === 'bishop') add(new THREE.ConeGeometry(0.06, 0.13, 6), top + 0.06);
  if (type === 'queen') { add(new THREE.CylinderGeometry(0.07, 0.05, 0.04, 8), top + 0.02); add(new THREE.IcosahedronGeometry(0.055, 0), top + 0.08); }
  if (type === 'king') { add(new THREE.BoxGeometry(0.035, 0.12, 0.035), top + 0.06); add(new THREE.BoxGeometry(0.1, 0.035, 0.035), top + 0.09); }
  return g;
}

const prototypes = (() => {
  let cache: Record<string, THREE.Group> | null = null;
  return () => {
    if (cache) return cache;
    const map: Record<string, THREE.Group> = {};
    for (const color of ['white', 'black'] as PieceColor[]) {
      const material = flat(COLOR[color], { roughness: 0.7 });
      for (const type of TYPES) map[`${color}-${type}`] = normalizeObject(buildShape(type, material), { targetHeight: TARGET_HEIGHT[type], anchor: 'base' });
    }
    cache = map;
    return map;
  };
})();

/** The piece prototypes, keyed `${color}-${type}`; callers clone them. */
export function usePiecePrototypes(): Record<string, THREE.Group> {
  return useMemo(() => prototypes(), []);
}
