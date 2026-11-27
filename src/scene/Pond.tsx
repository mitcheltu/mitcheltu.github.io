'use client';
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useExperience } from '@/state/experienceStore';
import { POND } from './worldLayout';
import { groundHeight } from './player/terrain';
import { useFishing } from '@/state/fishingStore';
import { FISH_MIN, FISH_MAX, type Fish } from './fishing';

// A small primitive pond in the west of the garden. Walk up to it and press E
// to start the fishing minigame; the rod appears while reeling and a primitive
// fish (scaled by the catch size) dangles from the line once landed.
//
// The water sits slightly below the surrounding ground so the rim reads as a
// bank rather than as a disc lying on the grass.
const POND_SINK = 0.5;
const WATER_R = 1.7; // pond radius (x); z is squashed to an ellipse

/** Primitive fish: ellipsoid body, cone tail + dorsal fin, bead eye. */
function FishModel({ fish }: { fish: Fish }) {
  const ref = useRef<THREE.Group>(null);
  // Map the catch length to a visible scale.
  const t = (fish.size - FISH_MIN) / (FISH_MAX - FISH_MIN);
  const s = 0.22 + t * 0.6;
  useFrame((state) => {
    const g = ref.current;
    if (!g) return;
    g.rotation.z = Math.sin(state.clock.elapsedTime * 6) * 0.18; // flapping
  });
  return (
    <group ref={ref} scale={s}>
      {/* body */}
      <mesh castShadow>
        <sphereGeometry args={[0.5, 20, 16]} />
        <meshStandardMaterial color="#6aa9d6" roughness={0.5} metalness={0.1} />
      </mesh>
      {/* squash the body into a fish shape via the parent transform */}
      <mesh position={[-0.55, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <coneGeometry args={[0.32, 0.5, 16]} />
        <meshStandardMaterial color="#5a97c4" roughness={0.5} />
      </mesh>
      {/* dorsal fin */}
      <mesh position={[0, 0.42, 0]} castShadow>
        <coneGeometry args={[0.18, 0.4, 12]} />
        <meshStandardMaterial color="#5a97c4" roughness={0.6} />
      </mesh>
      {/* eye */}
      <mesh position={[0.34, 0.12, 0.22]}>
        <sphereGeometry args={[0.06, 8, 8]} />
        <meshStandardMaterial color="#1a1a1a" />
      </mesh>
      <mesh position={[0.34, 0.12, -0.22]}>
        <sphereGeometry args={[0.06, 8, 8]} />
        <meshStandardMaterial color="#1a1a1a" />
      </mesh>
    </group>
  );
}

/** Fishing rod + line + bobber, shown while a line is in the water. */
function Rod({ caught }: { caught: boolean }) {
  // Rod butt sits low and to the near side; the tip reaches out over the water.
  return (
    <group>
      <mesh position={[0.9, 1.0, 1.4]} rotation={[0, 0, -Math.PI / 3]} castShadow>
        <cylinderGeometry args={[0.025, 0.04, 2.6, 8]} />
        <meshStandardMaterial color="#7a4a1e" roughness={0.7} />
      </mesh>
      {/* line down to the water surface */}
      <mesh position={[-0.25, 0.55, 1.4]}>
        <cylinderGeometry args={[0.006, 0.006, 1.5, 4]} />
        <meshStandardMaterial color="#dddddd" transparent opacity={0.6} />
      </mesh>
      {!caught && (
        <mesh position={[-0.25, 0.0, 1.4]} castShadow>
          <sphereGeometry args={[0.07, 12, 12]} />
          <meshStandardMaterial color="#d23b3b" roughness={0.4} />
        </mesh>
      )}
    </group>
  );
}

export function Pond() {
  const phase = useExperience((s) => s.phase);
  const status = useFishing((s) => s.status);
  const fish = useFishing((s) => s.fish);
  const rippleRef = useRef<THREE.Mesh>(null);

  const focused = phase === 'FOCUS_POND';
  const lineOut = focused && (status === 'reeling' || status === 'caught');

  useFrame((state) => {
    const m = rippleRef.current;
    if (!m) return;
    const k = 1 + Math.sin(state.clock.elapsedTime * 1.5) * 0.04;
    m.scale.set(k, k, 1);
  });

  return (
    <group position={[POND.x, groundHeight(POND.x, POND.z) - POND_SINK, POND.z]}>
      {/* mud / stone rim */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, 0]} receiveShadow>
        <circleGeometry args={[WATER_R + 0.35, 48]} />
        <meshStandardMaterial color="#4a3b2a" roughness={1} />
      </mesh>
      {/* water surface — entered by walking up and pressing E, not by clicking */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} scale={[1, 0.78, 1]} receiveShadow>
        <circleGeometry args={[WATER_R, 48]} />
        <meshStandardMaterial
          color="#2f6f9e"
          roughness={0.15}
          metalness={0.35}
          transparent
          opacity={0.9}
        />
      </mesh>
      {/* faint ripple ring for life */}
      <mesh ref={rippleRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[WATER_R * 0.45, WATER_R * 0.52, 40]} />
        <meshBasicMaterial color="#bfe0f5" transparent opacity={0.25} side={THREE.DoubleSide} />
      </mesh>

      {lineOut && <Rod caught={status === 'caught'} />}
      {focused && status === 'caught' && fish && (
        <group position={[-0.25, 0.7, 1.4]}>
          <FishModel fish={fish} />
        </group>
      )}
    </group>
  );
}
