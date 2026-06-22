'use client';
import { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { MODEL } from '@/lib/loaders';
import { normalizeObject } from './modelNormalize';

// World-unit span the board model is scaled to. Squares are 1 unit and the
// playable area is 8 units, so this is ~8 plus the model's border. Tune this
// number (live) until the squares line up under the pieces.
export const BOARD_SPAN = 8.6;

export function Board() {
  const { scene } = useGLTF(MODEL.board);
  const board = useMemo(
    () => normalizeObject(scene.clone(true), { targetSpan: BOARD_SPAN, anchor: 'top' }),
    [scene],
  );
  board.traverse((o) => {
    o.castShadow = true;
    o.receiveShadow = true;
  });
  return <primitive object={board} />;
}

useGLTF.preload(MODEL.board);
