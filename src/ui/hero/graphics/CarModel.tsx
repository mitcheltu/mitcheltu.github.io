'use client';

import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

/**
 * A basic model of the LiDAR RC car, from the parts list and wiring notes in
 * the project repository: a two-deck 4WD acrylic chassis on four TT gear
 * motors, a 2×18650 motor pack, an ESP32 with two TB6612FNG drivers, a USB
 * power bank for the logic, and an iPhone 12 Pro Max clamped on a mast facing
 * forward — its LiDAR is the car's only sensor.
 *
 * Units are centimetres; +x is forward, +y up. Monochrome to match the site.
 */

const C = {
  acrylic: '#e4e4e4', tire: '#161616', hub: '#a8a8a8', motor: '#8c8c8c', pcb: '#262626', chip: '#0c0c0c',
  shield: '#bdbdbd', brass: '#9a9a9a', phone: '#3a3a3a', glass: '#101010', lens: '#050505', bank: '#5a5a5a', cell: '#7a7a7a', wire: '#1c1c1c', board: '#f2f2f2',
};

function Box({ size, at, color, rough = 0.6 }: { size: [number, number, number]; at: [number, number, number]; color: string; rough?: number }) {
  return (
    <mesh position={at} castShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={rough} />
    </mesh>
  );
}

function Wheel({ at, side }: { at: [number, number, number]; side: 1 | -1 }) {
  return (
    <group position={at} rotation={[Math.PI / 2, 0, 0]}>
      <mesh castShadow>
        <cylinderGeometry args={[3.25, 3.25, 2.6, 28]} />
        <meshStandardMaterial color={C.tire} roughness={0.95} />
      </mesh>
      {[-0.9, 0, 0.9].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <torusGeometry args={[3.25, 0.12, 6, 28]} />
          <meshStandardMaterial color="#2c2c2c" roughness={1} />
        </mesh>
      ))}
      <mesh position={[0, side * 1.32, 0]}>
        <cylinderGeometry args={[2.1, 2.1, 0.1, 6]} />
        <meshStandardMaterial color={C.hub} roughness={0.5} />
      </mesh>
      <mesh position={[0, side * 1.4, 0]}>
        <cylinderGeometry args={[0.55, 0.55, 0.2, 12]} />
        <meshStandardMaterial color={C.tire} />
      </mesh>
    </group>
  );
}

function Wire({ points }: { points: [number, number, number][] }) {
  const geo = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 24, 0.09, 5, false), [points]);
  return (
    <mesh geometry={geo}>
      <meshStandardMaterial color={C.wire} roughness={0.8} />
    </mesh>
  );
}

/** The LiDAR's view: a curved wall of points in front of the phone, painted in by a sweeping scan line. */
function Scan({ animate }: { animate: boolean }) {
  const ref = useRef<THREE.Points>(null);
  const { geo, count } = useMemo(() => {
    const cols = 46, rows = 18, pts: number[] = [];
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const a = -0.62 + (1.24 * i) / (cols - 1);
        // A room corner and a box on the floor, so the scan reads as a scene.
        const wall = 21 + Math.abs(a) * 6 + (Math.abs(a - 0.3) < 0.14 && j < 6 ? -5 : 0);
        const y = 1 + j * 1.55;
        pts.push(9.6 + Math.cos(a) * wall, y, Math.sin(a) * wall);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    return { geo: g, count: pts.length / 3 };
  }, []);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = animate ? (clock.elapsedTime % 5) / 3.6 : 1;
    ref.current.geometry.setDrawRange(0, Math.floor(Math.min(1, t) * count));
  });
  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial color="#111" size={0.42} sizeAttenuation />
    </points>
  );
}

export function CarModel({ animate = true }: { animate?: boolean }) {
  const deckLow = 4.3, deckHigh = 8.0;
  return (
    <group>
      {/* Wheels and TT motors */}
      {([[7.6, 1], [-7.6, 1], [7.6, -1], [-7.6, -1]] as const).map(([x, s]) => (
        <group key={`${x}${s}`}>
          <Wheel at={[x, 3.25, s * 8.3]} side={s} />
          <Box size={[6.6, 2.2, 1.9]} at={[x * 0.78, 3.25, s * 5.4]} color={C.motor} />
        </group>
      ))}
      {/* Two acrylic decks on brass standoffs */}
      <Box size={[25, 0.32, 13.6]} at={[0, deckLow, 0]} color={C.acrylic} rough={0.25} />
      <Box size={[23, 0.32, 13]} at={[0, deckHigh, 0]} color={C.acrylic} rough={0.25} />
      {[[10, 5.6], [10, -5.6], [-10, 5.6], [-10, -5.6]].map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x, (deckLow + deckHigh) / 2, z]}>
          <cylinderGeometry args={[0.32, 0.32, deckHigh - deckLow, 6]} />
          <meshStandardMaterial color={C.brass} metalness={0.5} roughness={0.4} />
        </mesh>
      ))}
      {/* 2×18650 motor pack on the lower deck */}
      <Box size={[7.8, 1.9, 4.4]} at={[-1.5, deckLow + 1.1, 0]} color={C.pcb} />
      {[-1.05, 1.05].map((z) => (
        <mesh key={z} position={[-1.5, deckLow + 1.75, z]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.9, 0.9, 6.5, 16]} />
          <meshStandardMaterial color={C.cell} roughness={0.4} />
        </mesh>
      ))}
      {/* Upper deck: breadboard with the ESP32, two TB6612 drivers, and the USB power bank */}
      <Box size={[8.2, 0.9, 5.4]} at={[2.2, deckHigh + 0.6, 2.6]} color={C.board} rough={0.8} />
      <Box size={[5.2, 0.16, 2.8]} at={[2.2, deckHigh + 1.15, 2.6]} color={C.pcb} />
      <Box size={[1.8, 0.35, 1.6]} at={[3.2, deckHigh + 1.4, 2.6]} color={C.shield} rough={0.3} />
      <Box size={[0.8, 0.3, 0.9]} at={[-0.35, deckHigh + 1.35, 2.6]} color={C.shield} rough={0.3} />
      {[[2.0, -2.4], [5.2, -2.4]].map(([x, z]) => (
        <group key={x}>
          <Box size={[2.1, 0.16, 2.1]} at={[x, deckHigh + 0.25, z]} color={C.pcb} />
          <Box size={[0.8, 0.22, 0.6]} at={[x, deckHigh + 0.42, z]} color={C.chip} />
        </group>
      ))}
      <Box size={[9.2, 2.2, 6.2]} at={[-6.6, deckHigh + 1.27, 0]} color={C.bank} rough={0.5} />
      <Wire points={[[2.0, deckHigh + 0.4, -2.4], [3, deckHigh + 2.2, 0], [2.4, deckHigh + 1.3, 1.8]]} />
      <Wire points={[[5.2, deckHigh + 0.4, -2.4], [6, deckHigh + 2.6, 0.5], [4.2, deckHigh + 1.3, 2.2]]} />
      <Wire points={[[2.0, deckHigh + 0.3, -3.4], [4, deckHigh - 1, -6.6], [6, 3.3, -6.4]]} />
      <Wire points={[[5.2, deckHigh + 0.3, -3.4], [-2, deckHigh - 1.4, -6.6], [-6, 3.3, -6.4]]} />
      <Wire points={[[-2.1, deckHigh + 1.4, 0], [-1, deckHigh + 2.6, 1.4], [0, deckHigh + 1.3, 2.6]]} />
      {/* Phone mast and clamp */}
      <Box size={[1.2, 11, 1.2]} at={[8.6, deckHigh + 5.6, 0]} color={C.pcb} />
      <Box size={[1.8, 1.2, 9.4]} at={[9.2, deckHigh + 3.4, 0]} color={C.pcb} />
      <Box size={[1.8, 1.2, 9.4]} at={[9.2, deckHigh + 18.9, 0]} color={C.pcb} />
      {/* iPhone 12 Pro Max, portrait, back (cameras + LiDAR) facing forward */}
      <group position={[9.9, deckHigh + 11.15, 0]}>
        <Box size={[0.74, 16.1, 7.8]} at={[0, 0, 0]} color={C.phone} rough={0.35} />
        <Box size={[0.02, 15.6, 7.3]} at={[-0.38, 0, 0]} color={C.glass} rough={0.1} />
        <Box size={[0.25, 3.6, 3.6]} at={[0.48, 5.6, 1.7]} color="#2e2e2e" rough={0.2} />
        {[[6.5, 2.6], [4.6, 2.6], [5.6, 0.95]].map(([y, z]) => (
          <mesh key={`${y}${z}`} position={[0.66, y, z]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.62, 0.62, 0.18, 20]} />
            <meshStandardMaterial color={C.lens} roughness={0.05} />
          </mesh>
        ))}
        <mesh position={[0.64, 4.5, 0.95]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.32, 0.32, 0.14, 16]} />
          <meshStandardMaterial color="#000" roughness={0.05} />
        </mesh>
      </group>
      <Scan animate={animate} />
    </group>
  );
}
