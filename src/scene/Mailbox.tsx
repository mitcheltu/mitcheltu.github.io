'use client';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { MAILBOX } from './worldLayout';
import { groundHeight } from './player/terrain';
import { flat } from './lowPoly';
import { useMail } from '@/state/mailStore';

/**
 * A mailbox on a post beside the path. Walk up and press E to write a letter.
 * When one is sent, an envelope slides into the slot and the flag swings up.
 */
export function Mailbox() {
  const flag = useRef<THREE.Group>(null);
  const letter = useRef<THREE.Mesh>(null);
  const sentAt = useRef(-1);
  const seen = useRef(0);
  const mats = useMemo(() => ({ post: flat('#8a5a3b'), box: flat('#f1efe6'), dark: flat('#1b1d1f'), flag: flat('#d9736a'), paper: flat('#ffffff') }), []);
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);
  const y = groundHeight(MAILBOX.x, MAILBOX.z);

  useFrame((state, dt) => {
    const sent = useMail.getState().sent;
    const t = state.clock.elapsedTime;
    if (sent !== seen.current) { seen.current = sent; sentAt.current = t; }
    const since = sentAt.current < 0 ? Infinity : t - sentAt.current;
    const f = flag.current, l = letter.current;
    if (f) {
      const up = since < 30 ? -Math.PI / 2 : 0;
      f.rotation.z += (up - f.rotation.z) * (1 - Math.exp(-6 * Math.min(dt, 0.1)));
    }
    if (l) {
      // Slides in through the slot over half a second, then is gone.
      const p = Math.min(1, since / 0.6);
      l.visible = since < 0.6;
      l.position.set(0, 1.22, 0.75 - p * 0.75);
    }
  });

  return (
    <group position={[MAILBOX.x, y, MAILBOX.z]} rotation={[0, 0.5, 0]}>
      <mesh material={mats.post} position={[0, 0.55, 0]} castShadow><boxGeometry args={[0.14, 1.1, 0.14]} /></mesh>
      <mesh material={mats.box} position={[0, 1.2, 0]} castShadow><boxGeometry args={[0.42, 0.34, 0.62]} /></mesh>
      <mesh material={mats.box} position={[0, 1.37, 0]} rotation={[-Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.21, 0.21, 0.62, 8, 1, false, -Math.PI / 2, Math.PI]} /></mesh>
      {/* The slot, facing the path. */}
      <mesh material={mats.dark} position={[0, 1.27, 0.315]}><boxGeometry args={[0.24, 0.04, 0.02]} /></mesh>
      {/* The site's hexagon on its side. */}
      <mesh material={mats.dark} position={[0.215, 1.22, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.1, 0.1, 0.01, 6]} /></mesh>
      <group ref={flag} position={[-0.23, 1.12, -0.12]}>
        <mesh material={mats.flag} position={[0, 0.2, 0]}><boxGeometry args={[0.03, 0.4, 0.04]} /></mesh>
        <mesh material={mats.flag} position={[0, 0.36, -0.08]}><boxGeometry args={[0.03, 0.12, 0.16]} /></mesh>
      </group>
      <mesh ref={letter} material={mats.paper} visible={false}><boxGeometry args={[0.2, 0.01, 0.13]} /></mesh>
    </group>
  );
}
