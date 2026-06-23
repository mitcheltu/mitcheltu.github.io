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
      {/* No plinth: the board model has its own base/frame, and a box here
          would sit coplanar with the playing surface (z-fighting hides the
          tiles). Add a stand later sized to sit clearly *below* the board. */}
      <group scale={SCALE}>
        <Board />
        <Pieces pieces={startPosition} />
      </group>
    </group>
  );
}
