'use client';
import { Sky } from '@react-three/drei';

// Large sphere whose crest sits just under the board, reading as a gentle
// grassy hill that curves away to the horizon.
const HILL_RADIUS = 60;
const HILL_TOP_Y = -0.45; // just below the board's underside

export function Scenery() {
  return (
    <>
      <Sky sunPosition={[50, 80, 50]} turbidity={5} rayleigh={1.2} />
      {/* Outdoor sky/ground bounce light. */}
      <hemisphereLight args={['#bfe3ff', '#4f7d33', 0.9]} />
      <mesh position={[0, HILL_TOP_Y - HILL_RADIUS, 0]} receiveShadow>
        <sphereGeometry args={[HILL_RADIUS, 96, 96]} />
        <meshStandardMaterial color="#5a8f3c" roughness={1} metalness={0} />
      </mesh>
    </>
  );
}
