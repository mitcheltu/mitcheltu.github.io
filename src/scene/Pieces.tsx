'use client';
import { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { squareToWorld } from '@/lib/coords';
import { MODEL } from '@/lib/loaders';
import { normalizeObject } from './modelNormalize';
import type { PieceState, PieceType, PieceColor } from '@/lib/startPosition';

// Target world-unit heights per piece type (the source set is "all white", so
// black pieces reuse the same geometry with a darkened material).
const TARGET_HEIGHT: Record<PieceType, number> = {
  pawn: 0.5, knight: 0.7, bishop: 0.8, rook: 0.65, queen: 1.0, king: 1.1,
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

function PieceMesh({ proto, piece }: { proto: THREE.Group; piece: PieceState }) {
  const obj = useMemo(() => proto.clone(true), [proto]);
  const { x, z } = squareToWorld(piece.square);
  return (
    <group
      position={[x, 0, z]}
      rotation={[0, piece.color === 'black' ? Math.PI : 0, 0]}
      data-piece={piece.id}
    >
      <primitive object={obj} />
    </group>
  );
}

export function Pieces({ pieces }: { pieces: PieceState[] }) {
  // useGLTF is called once per type in a fixed order (rules-of-hooks safe).
  const scenes: Record<PieceType, THREE.Object3D> = {
    pawn: useGLTF(MODEL.pawn).scene,
    knight: useGLTF(MODEL.knight).scene,
    bishop: useGLTF(MODEL.bishop).scene,
    rook: useGLTF(MODEL.rook).scene,
    queen: useGLTF(MODEL.queen).scene,
    king: useGLTF(MODEL.king).scene,
  };

  const prototypes = useMemo(() => {
    const map = {} as Record<string, THREE.Group>;
    for (const type of TYPES) {
      map[`white-${type}`] = buildPrototype(scenes[type], type, 'white');
      map[`black-${type}`] = buildPrototype(scenes[type], type, 'black');
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenes.pawn, scenes.knight, scenes.bishop, scenes.rook, scenes.queen, scenes.king]);

  return (
    <group>
      {pieces.map((p) => (
        <PieceMesh key={p.id} proto={prototypes[`${p.color}-${p.type}`]} piece={p} />
      ))}
    </group>
  );
}

for (const type of TYPES) useGLTF.preload(MODEL[type]);
