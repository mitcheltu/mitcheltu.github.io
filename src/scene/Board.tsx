'use client';
import { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { MODEL } from '@/lib/loaders';
import { normalizeObject } from './modelNormalize';

// World-unit span the full board model is scaled to. The model has a 1-tile
// margin on every side, so its footprint is effectively 10x10 tiles; scaling
// the whole thing to 10 makes the inner 8x8 playing area exactly 8 units —
// i.e. 1 unit per square, matching squareToWorld's piece spacing.
export const BOARD_SPAN = 10;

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
