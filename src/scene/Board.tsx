'use client';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { fileOf, rankOf, squareToWorld } from '@/lib/coords';
import { flat, PALETTE } from './lowPoly';

// Board-space footprint: an 8×8 playing area of 1-unit squares (matching
// squareToWorld's piece spacing) inside a one-square wooden frame, so the whole
// board spans 10 units. Its playing surface is at y = 0.
export const BOARD_SPAN = 10;

const FILES = 'abcdefgh';

export function Board() {
  const { light, dark, frame } = useMemo(() => {
    const lightSquares: THREE.BufferGeometry[] = [], darkSquares: THREE.BufferGeometry[] = [];
    for (let f = 0; f < 8; f++) for (let r = 0; r < 8; r++) {
      const sq = `${FILES[f]}${r + 1}`, { x, z } = squareToWorld(sq);
      const box = new THREE.BoxGeometry(1, 0.3, 1).translate(x, -0.15, z);
      ((fileOf(sq) + rankOf(sq)) % 2 === 0 ? darkSquares : lightSquares).push(box);
    }
    const join = (list: THREE.BufferGeometry[]) => { const m = mergeGeometries(list)!; list.forEach((g) => g.dispose()); return m; };
    return {
      light: join(lightSquares),
      dark: join(darkSquares),
      frame: new THREE.BoxGeometry(BOARD_SPAN, 0.6, BOARD_SPAN).translate(0, -0.34, 0),
    };
  }, []);
  const materials = useMemo(() => ({ light: flat('#f3e6c8'), dark: flat('#5f8f5a'), frame: flat(PALETTE.woodDark) }), []);
  useEffect(() => () => { light.dispose(); dark.dispose(); frame.dispose(); Object.values(materials).forEach((m) => m.dispose()); }, [light, dark, frame, materials]);
  return (
    <group>
      <mesh geometry={light} material={materials.light} receiveShadow />
      <mesh geometry={dark} material={materials.dark} receiveShadow />
      <mesh geometry={frame} material={materials.frame} castShadow receiveShadow />
    </group>
  );
}
