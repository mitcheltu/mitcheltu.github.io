import type { Square } from './coords';

export type PieceType = 'pawn' | 'knight' | 'bishop' | 'rook' | 'queen' | 'king';
export type PieceColor = 'white' | 'black';
export interface PieceState { id: string; type: PieceType; color: PieceColor; square: Square; }

const BACK_RANK: PieceType[] =
  ['rook','knight','bishop','queen','king','bishop','knight','rook'];
const FILES = 'abcdefgh';

function buildSide(color: PieceColor, backRank: string, pawnRank: string): PieceState[] {
  const pieces: PieceState[] = [];
  for (let f = 0; f < 8; f++) {
    pieces.push({ id: `${color}-${BACK_RANK[f]}-${f}`, type: BACK_RANK[f], color, square: `${FILES[f]}${backRank}` });
    pieces.push({ id: `${color}-pawn-${f}`, type: 'pawn', color, square: `${FILES[f]}${pawnRank}` });
  }
  return pieces;
}

export const startPosition: PieceState[] = [
  ...buildSide('white', '1', '2'),
  ...buildSide('black', '8', '7'),
];
