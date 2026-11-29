'use client';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CHESS, DOOR_ISLAND, MAILBOX, POND, TRACK_START, type InteractionTarget } from './worldLayout';
import { SIGN } from './stadiumLayout';
import { groundHeight } from './player/terrain';
import { ICON_PATHS, type IconName } from '@/ui/iconPaths';
import { useExperience } from '@/state/experienceStore';

/**
 * Hexagons floating over everything you can do, bobbing gently, each with the
 * same icon the HUD uses for it: they say "something here" from across the
 * island without a word. They fade out far away and when you are sat at the
 * thing they mark.
 */

interface Beacon { id: InteractionTarget; x: number; z: number; lift: number; icon: IconName }

const BEACONS: Beacon[] = [
  { id: 'chess', x: CHESS.x, z: CHESS.z, lift: 2.5, icon: 'knight' },
  { id: 'pond', x: POND.x, z: POND.z, lift: 2.2, icon: 'rod' },
  { id: 'mail', x: MAILBOX.x, z: MAILBOX.z, lift: 2.3, icon: 'mail' },
  { id: 'door', x: DOOR_ISLAND.x, z: DOOR_ISLAND.z, lift: 4.1, icon: 'door' },
  { id: 'track', x: TRACK_START.x, z: TRACK_START.z, lift: 2.6, icon: 'run' },
  { id: 'video', x: SIGN.x, z: SIGN.z, lift: 3.7, icon: 'play' },
];

const FOCUS_OF: Partial<Record<string, string>> = { FOCUS_CHESS: 'chess', FOCUS_POND: 'pond', FOCUS_MAIL: 'mail', FOCUS_TRACK: 'track' };
const NEAR = 34, FAR = 46, SIZE = 0.75;

/** A hexagon badge with an icon, drawn once into a canvas. */
export function badge(icon: IconName): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  if (!g) return null;
  const hex = (r: number) => {
    g.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = Math.PI / 6 + (k * Math.PI) / 3;
      g.lineTo(64 + r * Math.cos(a), 64 + r * Math.sin(a));
    }
    g.closePath();
  };
  hex(58);
  g.fillStyle = 'rgba(10,10,10,0.88)';
  g.fill();
  g.lineWidth = 6;
  g.strokeStyle = '#ffffff';
  g.stroke();
  hex(47);
  g.lineWidth = 2;
  g.strokeStyle = 'rgba(126,224,138,0.8)';
  g.stroke();
  g.save();
  g.translate(64 - 30, 64 - 30);
  g.scale(60 / 24, 60 / 24);
  g.lineWidth = 2;
  g.lineCap = 'square';
  g.lineJoin = 'miter';
  g.strokeStyle = g.fillStyle = '#ffffff';
  const spec = ICON_PATHS[icon];
  for (const d of spec.d) {
    const path = new Path2D(d);
    if ('filled' in spec && spec.filled) g.fill(path);
    else g.stroke(path);
  }
  g.restore();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function Beacons() {
  const sprites = useRef<(THREE.Sprite | null)[]>([]);
  const materials = useMemo(() => BEACONS.map((b) => {
    const map = badge(b.icon);
    return map ? new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false, toneMapped: false }) : null;
  }), []);
  useEffect(() => () => materials.forEach((m) => { m?.map?.dispose(); m?.dispose(); }), [materials]);
  const bases = useMemo(() => BEACONS.map((b) => groundHeight(b.x, b.z) + b.lift), []);

  useFrame(({ camera, clock }) => {
    const t = clock.elapsedTime, at = FOCUS_OF[useExperience.getState().phase];
    BEACONS.forEach((b, i) => {
      const s = sprites.current[i];
      if (!s) return;
      const d = Math.hypot(camera.position.x - b.x, camera.position.z - b.z);
      // Out of sight far away, and out of the way once you are standing at the thing.
      const far = Math.min(1, Math.max(0, (FAR - d) / (FAR - NEAR)));
      const near = Math.min(1, Math.max(0, (d - 2.2) / 2.5));
      const fade = b.id === at ? 0 : far * near;
      s.visible = fade > 0.01;
      (s.material as THREE.SpriteMaterial).opacity = fade;
      // A little bigger with distance, so the far ones still read.
      s.scale.setScalar(SIZE * Math.min(2.2, 0.85 + d / 20));
      s.position.y = bases[i] + Math.sin(t * 1.7 + i * 1.3) * 0.14;
    });
  });

  return (
    <group data-beacons>
      {BEACONS.map((b, i) => materials[i] && (
        <sprite key={b.id} ref={(s) => { sprites.current[i] = s; }} material={materials[i]} position={[b.x, bases[i], b.z]} scale={[SIZE, SIZE, SIZE]} renderOrder={5} />
      ))}
    </group>
  );
}
