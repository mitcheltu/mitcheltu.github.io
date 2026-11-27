'use client';
import { Board } from './Board';
import { InteractiveChessBoard } from './InteractiveChessBoard';
import { Table } from './Table';
import { CHESS } from './worldLayout';
import { groundHeight } from './player/terrain';

// Shrink the full board to sit on the tabletop (board span 10 → ~1.3 world units).
const SCALE = 0.13;
// Lift so the board's underside rests on the table surface rather than sinking
// into it (board height ≈0.666 in board-space × SCALE).
const BOARD_LIFT = 0.666 * SCALE;

// The board is pure scenery until someone sits down at it. There is nothing to
// poll: a match against the engine lives entirely in matchStore on this client,
// and the server never sees it until a win is submitted.
export function ChessStation() {
  return (
    <group
      position={[CHESS.x, groundHeight(CHESS.x, CHESS.z), CHESS.z]}
      data-chess-station
    >
      <Table>
        <group scale={SCALE} position={[0, BOARD_LIFT, 0]}>
          <Board />
          <InteractiveChessBoard />
        </group>
      </Table>
    </group>
  );
}
