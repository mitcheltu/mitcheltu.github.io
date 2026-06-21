'use client';
import { squareToWorld } from '@/lib/coords';

const FILES = 'abcdefgh';

export function Board() {
  const tiles = [];
  for (let f = 0; f < 8; f++) {
    for (let r = 0; r < 8; r++) {
      const sq = `${FILES[f]}${r + 1}`;
      const { x, z } = squareToWorld(sq);
      const dark = (f + r) % 2 === 0;
      tiles.push(
        <mesh key={sq} position={[x, -0.05, z]} receiveShadow>
          <boxGeometry args={[1, 0.1, 1]} />
          <meshStandardMaterial color={dark ? '#5b4636' : '#d9c3a3'} />
        </mesh>,
      );
    }
  }
  return <group>{tiles}</group>;
}
