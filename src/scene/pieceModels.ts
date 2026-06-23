'use client';
import { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { MODEL } from '@/lib/loaders';
import { normalizeObject } from './modelNormalize';
import type { PieceType, PieceColor } from '@/lib/startPosition';

// Target world-unit heights per piece type (the source set is "all white", so
// black pieces reuse the same geometry with a darkened material).
export const TARGET_HEIGHT: Record<PieceType, number> = {
  pawn: 0.58, knight: 0.8, bishop: 0.92, rook: 0.75, queen: 1.15, king: 1.27,
};
const COLOR: Record<PieceColor, THREE.Color> = {
  white: new THREE.Color('#efe6d4'),
  black: new THREE.Color('#2b2b2b'),
};
const TYPES: PieceType[] = ['pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];

function buildPrototype(scene: THREE.Object3D, type: PieceType, color: PieceColor): THREE.Group {
  const clone = scene.clone(true);
  clone.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const src = mesh.material as THREE.MeshStandardMaterial;
      const mat = src.clone();
      mat.color = COLOR[color].clone();
      mesh.material = mat;
    }
  });
  return normalizeObject(clone, { targetHeight: TARGET_HEIGHT[type], anchor: 'base' });
}

/** Loads all 6 piece GLBs once and returns normalized prototypes keyed `${color}-${type}`. */
export function usePiecePrototypes(): Record<string, THREE.Group> {
  const scenes: Record<PieceType, THREE.Object3D> = {
    pawn: useGLTF(MODEL.pawn).scene,
    knight: useGLTF(MODEL.knight).scene,
    bishop: useGLTF(MODEL.bishop).scene,
    rook: useGLTF(MODEL.rook).scene,
    queen: useGLTF(MODEL.queen).scene,
    king: useGLTF(MODEL.king).scene,
  };
  return useMemo(() => {
    const map = {} as Record<string, THREE.Group>;
    for (const type of TYPES) {
      map[`white-${type}`] = buildPrototype(scenes[type], type, 'white');
      map[`black-${type}`] = buildPrototype(scenes[type], type, 'black');
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenes.pawn, scenes.knight, scenes.bishop, scenes.rook, scenes.queen, scenes.king]);
}

for (const type of TYPES) useGLTF.preload(MODEL[type]);
