'use client';
import { useEffect } from 'react';
import { Board } from './Board';
import { InteractiveChessBoard } from './InteractiveChessBoard';
import { useExperience } from '@/state/experienceStore';
import { useChessStore } from '@/state/chessStore';

const STATION_POS: [number, number, number] = [0, 0, 3];
const SCALE = 0.45; // shrink the full board to sit as one garden feature

export function ChessStation() {
  const focusChess = useExperience((s) => s.focusChess);
  const phase = useExperience((s) => s.phase);
  const fetchState = useChessStore((s) => s.fetchState);

  // Load the live game once, then poll while the station is focused.
  useEffect(() => {
    fetchState();
  }, [fetchState]);
  useEffect(() => {
    if (phase !== 'CHESS_FOCUS') return;
    const id = setInterval(fetchState, 4000);
    return () => clearInterval(id);
  }, [phase, fetchState]);

  return (
    <group
      position={STATION_POS}
      data-chess-station
      onClick={(e) => { e.stopPropagation(); focusChess(); }}
    >
      <group scale={SCALE}>
        <Board />
        <InteractiveChessBoard />
      </group>
    </group>
  );
}
