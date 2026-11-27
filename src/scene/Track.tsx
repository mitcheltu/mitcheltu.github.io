'use client';
import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TRACK_START, TRACK_LENGTH } from './worldLayout';
import { groundHeight } from './player/terrain';
import { useExperience } from '@/state/experienceStore';
import { useDash } from '@/state/dashStore';

// The sprint course: a lane laid dead straight down the +X axis from the start
// line, conforming to the ground beneath it.
//
// It used to be built from short horizontal planes each dropped to the ground
// height at its own centre. Because the ground curves, every plane sat level
// while its neighbours sat lower, so the lane sawtoothed and read as bending
// away. The fix is to build it as ONE ribbon whose vertices sit exactly on the
// ground — straight in X and Z by construction, and continuous in Y.

const LANE_WIDTH = 2.6;
const SEGMENTS = 128;
/** Lift above the ground to avoid z-fighting with the grass. */
const LIFT = 0.02;

/** A ribbon along +X whose vertices sample the terrain. */
function useLaneGeometry(width: number, lift: number) {
  return useMemo(() => {
    const geometry = new THREE.BufferGeometry();
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const half = width / 2;
    for (let i = 0; i <= SEGMENTS; i++) {
      const t = i / SEGMENTS;
      const x = TRACK_START.x + TRACK_LENGTH * t;
      const zL = TRACK_START.z - half;
      const zR = TRACK_START.z + half;

      positions.push(x, groundHeight(x, zL) + lift, zL);
      positions.push(x, groundHeight(x, zR) + lift, zR);
      uvs.push(t, 0, t, 1);

      if (i < SEGMENTS) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }

    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }, [width, lift]);
}

function Lane() {
  const surface = useLaneGeometry(LANE_WIDTH, LIFT);
  // Two hairline ribbons at the lane edges. Nothing reads "straight" like a
  // pair of parallel lines running to a vanishing point.
  const leftEdge = useLaneGeometry(LANE_WIDTH + 0.16, LIFT - 0.005);

  return (
    <group>
      <mesh geometry={leftEdge} receiveShadow>
        <meshStandardMaterial color="#f0ece1" roughness={0.95} />
      </mesh>
      <mesh geometry={surface} receiveShadow>
        <meshStandardMaterial color="#a8503c" roughness={1} />
      </mesh>
    </group>
  );
}

/** Start, finish, and a marker every 10m so distance is legible while running. */
function Markings() {
  const marks = useMemo(() => {
    const out: { x: number; y: number; major: boolean }[] = [];
    for (let d = 0; d <= TRACK_LENGTH; d += 10) {
      const x = TRACK_START.x + d;
      out.push({
        x,
        y: groundHeight(x, TRACK_START.z),
        major: d === 0 || d === TRACK_LENGTH,
      });
    }
    return out;
  }, []);

  return (
    <group>
      {marks.map((m, i) => (
        <mesh
          key={i}
          position={[m.x, m.y + LIFT + 0.005, TRACK_START.z]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[m.major ? 0.4 : 0.16, LANE_WIDTH]} />
          <meshStandardMaterial
            color={m.major ? '#f0ece1' : '#d8cfc0'}
            roughness={0.9}
          />
        </mesh>
      ))}
    </group>
  );
}

export function Track() {
  const phase = useExperience((s) => s.phase);
  const tick = useDash((s) => s.tick);

  // The run advances here rather than in the HUD, so the simulation keeps step
  // with the render loop that draws it.
  useFrame(() => {
    if (phase !== 'FOCUS_TRACK') return;
    if (useDash.getState().run.status === 'running') tick();
  });

  const startY = groundHeight(TRACK_START.x, TRACK_START.z);

  return (
    <group>
      <Lane />
      <Markings />

      {/* Start-line post, so the interactable is findable from across the field.
          No runner model: the sprint is run in first person, so the runner is
          the camera. */}
      <mesh
        position={[TRACK_START.x, startY + 1.2, TRACK_START.z - LANE_WIDTH]}
        castShadow
      >
        <cylinderGeometry args={[0.07, 0.07, 2.4, 8]} />
        <meshStandardMaterial color="#f0ece1" roughness={0.7} />
      </mesh>
      <mesh
        position={[TRACK_START.x, startY + 2.3, TRACK_START.z - LANE_WIDTH]}
        castShadow
      >
        <boxGeometry args={[0.9, 0.45, 0.06]} />
        <meshStandardMaterial color="#d9736a" roughness={0.8} />
      </mesh>
    </group>
  );
}
