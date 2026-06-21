'use client';
import { squareToWorld } from '@/lib/coords';
import type { PieceState, PieceType } from '@/lib/startPosition';

const HEIGHT: Record<PieceType, number> = {
  pawn: 0.5, knight: 0.7, bishop: 0.8, rook: 0.65, queen: 1.0, king: 1.1,
};

function PieceMesh({ piece }: { piece: PieceState }) {
  const { x, z } = squareToWorld(piece.square);
  const h = HEIGHT[piece.type];
  const color = piece.color === 'white' ? '#efe6d4' : '#2b2b2b';
  return (
    <group position={[x, 0, z]} data-piece={piece.id}>
      <mesh position={[0, h / 2, 0]} castShadow>
        <cylinderGeometry args={[0.28, 0.34, h, 24]} />
        <meshStandardMaterial color={color} roughness={0.4} metalness={0.05} />
      </mesh>
    </group>
  );
}

export function Pieces({ pieces }: { pieces: PieceState[] }) {
  return <group>{pieces.map((p) => <PieceMesh key={p.id} piece={p} />)}</group>;
}
