'use client';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SIGN, SPRINT_Z, TRACK_START } from './stadiumLayout';
import { flat } from './lowPoly';
import { useDash } from '@/state/dashStore';
import { MY_100M } from '@/data/sprint';
import { pixelFont } from '@/ui/hero/fonts';

// At the 100 m start: the starter, pistol raised, who fires it on "go" with a
// flash and a puff of smoke; and a sign on the apron with my own run on it,
// "Try to beat my time!", the video's thumbnail and 10.99. Walk up to the
// sign and press E to watch it.

const SIGN_TURN = Math.atan2(TRACK_START.x - SIGN.x, SPRINT_Z - SIGN.z);
const STARTER = { x: TRACK_START.x + 2.4, z: SPRINT_Z - 6.4 };

/** Draws the sign: the line, the thumbnail with a play button, and the time. Redrawn once the thumbnail and font arrive. */
function makeSignTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 400;
  const g = c.getContext('2d');
  if (!g) return null;
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const family = pixelFont.style.fontFamily;
  let thumb: HTMLImageElement | null = null;
  const draw = () => {
    g.fillStyle = '#0a0a0a';
    g.fillRect(0, 0, 512, 400);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 6;
    g.strokeRect(10, 10, 492, 380);
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.font = `700 30px ${family}, monospace`;
    g.fillText(MY_100M.line.toUpperCase(), 256, 62);
    const x = 96, y = 86, w = 320, h = 180;
    if (thumb) g.drawImage(thumb, 0, thumb.naturalHeight * 0.125, thumb.naturalWidth, thumb.naturalHeight * 0.75, x, y, w, h);
    else { g.fillStyle = '#222'; g.fillRect(x, y, w, h); }
    // A play button over the middle of it.
    g.fillStyle = 'rgba(10,10,10,0.75)';
    g.beginPath();
    for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3; g.lineTo(256 + 34 * Math.cos(a), 176 + 34 * Math.sin(a)); }
    g.closePath();
    g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(246, 160); g.lineTo(246, 192); g.lineTo(272, 176); g.closePath();
    g.fill();
    g.fillStyle = '#7ee08a';
    g.font = `700 82px ${family}, monospace`;
    g.fillText(MY_100M.time.toFixed(2), 256, 360);
    texture.needsUpdate = true;
  };
  draw();
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => { thumb = img; draw(); };
  img.src = MY_100M.thumbnail;
  void document.fonts?.load(`700 30px ${family}`).then(draw).catch(() => {});
  return texture;
}

function useSignTexture() {
  const texture = useMemo(() => makeSignTexture(), []);
  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
}

function Sign() {
  const map = useSignTexture();
  const mats = useMemo(() => ({ post: flat('#d8d6ce'), back: flat('#1b1d1f') }), []);
  useEffect(() => () => { mats.post.dispose(); mats.back.dispose(); }, [mats]);
  return (
    <group position={[SIGN.x, 0, SIGN.z]} rotation={[0, SIGN_TURN, 0]}>
      {[-1, 1].map((s) => <mesh key={s} material={mats.post} position={[s * 1.05, 1.1, -0.04]} castShadow><boxGeometry args={[0.1, 2.2, 0.1]} /></mesh>)}
      <mesh material={mats.back} position={[0, 2.05, -0.05]} castShadow><boxGeometry args={[2.3, 1.82, 0.06]} /></mesh>
      {map && <mesh position={[0, 2.05, -0.015]}><planeGeometry args={[2.2, 1.72]} /><meshBasicMaterial map={map} toneMapped={false} /></mesh>}
    </group>
  );
}

/** The starter: a figure in white, arm up, pistol pointed at the sky. */
function Starter() {
  const flash = useRef<THREE.Mesh>(null);
  const smoke = useRef<THREE.Mesh>(null);
  const firedAt = useRef(-10);
  const seen = useRef(0);
  const mats = useMemo(() => ({
    shirt: flat('#f1efe6'), legs: flat('#2c3238'), skin: flat('#d9a47a'), gun: flat('#111111'),
    flash: new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, toneMapped: false }),
    smoke: new THREE.MeshStandardMaterial({ color: '#f4f4f4', transparent: true, flatShading: true, depthWrite: false }),
  }), []);
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, shots = useDash.getState().shots;
    if (shots !== seen.current) { seen.current = shots; firedAt.current = t; }
    const since = t - firedAt.current;
    if (flash.current) {
      flash.current.visible = since < 0.12;
      flash.current.scale.setScalar(1 + since * 8);
    }
    if (smoke.current) {
      smoke.current.visible = since < 1.6;
      smoke.current.scale.setScalar(0.15 + since * 0.5);
      smoke.current.position.y = 2.42 + since * 0.35;
      (smoke.current.material as THREE.MeshStandardMaterial).opacity = Math.max(0, 0.8 - since * 0.5);
    }
  });
  const facing = Math.atan2(TRACK_START.x - STARTER.x, SPRINT_Z - STARTER.z);
  return (
    <group position={[STARTER.x, 0, STARTER.z]} rotation={[0, facing, 0]}>
      {[-0.11, 0.11].map((x) => <mesh key={x} material={mats.legs} position={[x, 0.45, 0]} castShadow><boxGeometry args={[0.16, 0.9, 0.18]} /></mesh>)}
      <mesh material={mats.shirt} position={[0, 1.22, 0]} castShadow><boxGeometry args={[0.5, 0.66, 0.28]} /></mesh>
      <mesh material={mats.skin} position={[0, 1.72, 0]} castShadow><icosahedronGeometry args={[0.16, 0]} /></mesh>
      <mesh material={mats.shirt} position={[-0.32, 1.2, 0]} rotation={[0, 0, 0.12]} castShadow><boxGeometry args={[0.12, 0.6, 0.12]} /></mesh>
      {/* The raised arm and the pistol. */}
      <mesh material={mats.shirt} position={[0.32, 1.72, 0]} rotation={[0, 0, -0.18]} castShadow><boxGeometry args={[0.12, 0.62, 0.12]} /></mesh>
      <mesh material={mats.gun} position={[0.38, 2.12, 0]}><boxGeometry args={[0.07, 0.24, 0.07]} /></mesh>
      <mesh ref={flash} material={mats.flash} position={[0.38, 2.3, 0]} visible={false}><icosahedronGeometry args={[0.1, 0]} /></mesh>
      <mesh ref={smoke} material={mats.smoke} position={[0.38, 2.42, 0]} visible={false}><icosahedronGeometry args={[1, 1]} /></mesh>
    </group>
  );
}

export function StartLine() {
  return (
    <group data-start-line>
      <Sign />
      <Starter />
    </group>
  );
}
