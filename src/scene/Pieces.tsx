'use client';
import { useMemo } from 'react';
import * as THREE from 'three';
import { squareToWorld } from '@/lib/coords';
import { usePiecePrototypes } from './pieceModels';
import type { PieceState } from '@/lib/startPosition';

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
  const prototypes = usePiecePrototypes();
  return (
    <group>
      {pieces.map((p) => (
        <PieceMesh key={p.id} proto={prototypes[`${p.color}-${p.type}`]} piece={p} />
      ))}
    </group>
  );
}
