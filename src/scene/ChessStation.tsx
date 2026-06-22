'use client';
import { Board } from './Board';
import { Pieces } from './Pieces';
import { startPosition } from '@/lib/startPosition';
import { useExperience } from '@/state/experienceStore';

const STATION_POS: [number, number, number] = [0, 0, 3];
const SCALE = 0.45; // shrink the full board to sit as one garden feature

export function ChessStation() {
  const focusChess = useExperience((s) => s.focusChess);
  return (
    <group
      position={STATION_POS}
      data-chess-station
      onClick={(e) => { e.stopPropagation(); focusChess(); }}
    >
      {/* plinth */}
      <mesh position={[0, -0.15, 0]} receiveShadow>
        <boxGeometry args={[8.4 * SCALE, 0.3, 8.4 * SCALE]} />
        <meshStandardMaterial color="#6b441f" />
      </mesh>
      <group scale={SCALE}>
        <Board />
        <Pieces pieces={startPosition} />
      </group>
    </group>
  );
}
