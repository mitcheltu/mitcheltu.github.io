'use client';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { squareToWorld } from '@/lib/coords';
import { legalMoves } from '@/lib/chessGame';
import { badge } from './Beacons';

// The first-move hint, in board space (one unit per square): a hexagon with a
// drag icon lifts off one of your pieces, glides to a square it can go to, and
// stomps down there, over and over, until you make a move of your own. Both
// squares get a hexagon ring, so the gesture reads without a word.

const LOOP = 2.4;
const OPENINGS = { w: ['e2e4', 'd2d4', 'g1f3'], b: ['e7e5', 'd7d5', 'g8f6'] };

function hintMove(fen: string, color: 'w' | 'b'): [string, string] | null {
  const legal = legalMoves(fen).map((m) => `${m.from}${m.to}`);
  const pick = OPENINGS[color].find((u) => legal.includes(u)) ?? legal[0];
  return pick ? [pick.slice(0, 2), pick.slice(2, 4)] : null;
}

export function DragHint({ fen, color }: { fen: string; color: 'w' | 'b' }) {
  const move = useMemo(() => hintMove(fen, color), [fen, color]);
  const sprite = useRef<THREE.Sprite>(null);
  const rings = useRef<(THREE.Mesh | null)[]>([]);
  const material = useMemo(() => {
    const map = badge('drag');
    return map ? new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, toneMapped: false }) : null;
  }, []);
  useEffect(() => () => { material?.map?.dispose(); material?.dispose(); }, [material]);
  const ringGeometry = useMemo(() => new THREE.RingGeometry(0.36, 0.46, 6).rotateX(-Math.PI / 2), []);
  useEffect(() => () => ringGeometry.dispose(), [ringGeometry]);

  useFrame(({ clock }) => {
    const s = sprite.current;
    if (!s || !move) return;
    const from = squareToWorld(move[0]), to = squareToWorld(move[1]);
    const t = clock.elapsedTime % LOOP;
    const ease = (u: number) => u * u * (3 - 2 * u);
    let x = from.x, z = from.z, y = 1.7, alpha = 1;
    if (t < 0.35) { y = 1.2 + ease(t / 0.35) * 1.1; alpha = t / 0.35; }
    else if (t < 1.35) { const u = ease((t - 0.35) / 1.0); x = from.x + (to.x - from.x) * u; z = from.z + (to.z - from.z) * u; y = 2.3 + Math.sin(u * Math.PI) * 0.4; }
    else if (t < 1.75) { x = to.x; z = to.z; const u = (t - 1.35) / 0.4; y = 2.3 - ease(u) * 1.1; }
    else { x = to.x; z = to.z; y = 1.2; alpha = Math.max(0, 1 - (t - 1.75) / 0.35); }
    s.position.set(x, y, z);
    (s.material as THREE.SpriteMaterial).opacity = alpha;
    rings.current.forEach((r, i) => {
      if (!r) return;
      const sq = i === 0 ? from : to;
      r.position.set(sq.x, 0.04, sq.z);
      const pulse = i === 1 && t > 1.35 && t < 2 ? 1 + (t - 1.35) * 0.5 : 1;
      r.scale.setScalar(pulse);
      (r.material as THREE.MeshBasicMaterial).opacity = i === 0 ? 0.55 : 0.85 * (t > 1.35 ? 1 : 0.5);
    });
  });

  if (!move || !material) return null;
  return (
    <group>
      <sprite ref={sprite} material={material} scale={[1.25, 1.25, 1.25]} renderOrder={10} />
      {[0, 1].map((i) => (
        <mesh key={i} ref={(m) => { rings.current[i] = m; }} geometry={ringGeometry}>
          <meshBasicMaterial color="#7ee08a" transparent opacity={0.7} depthWrite={false} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}
