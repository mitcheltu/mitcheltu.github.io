import { Chess } from 'chess.js';

export const START_FEN = new Chess().fen();
export type GameStatus = 'active' | 'checkmate' | 'stalemate' | 'draw';
export interface LegalMove { uci: string; san: string; from: string; to: string; }

export function legalMoves(fen: string): LegalMove[] {
  const c = new Chess(fen);
  return c.moves({ verbose: true }).map((m) => ({
    uci: m.from + m.to + (m.promotion ?? ''),
    san: m.san,
    from: m.from,
    to: m.to,
  }));
}

export function sideToMove(fen: string): 'w' | 'b' {
  return new Chess(fen).turn();
}

export function applyMoveUci(fen: string, uci: string): { fen: string; san: string } | null {
  const c = new Chess(fen);
  const from = uci.slice(0, 2);
  const to = uci.slice(2, 4);
  const promotion = uci.length > 4 ? uci[4] : undefined;
  try {
    const m = c.move({ from, to, promotion });
    if (!m) return null;
    return { fen: c.fen(), san: m.san };
  } catch {
    return null;
  }
}

export type PieceTypeLong = 'pawn' | 'knight' | 'bishop' | 'rook' | 'queen' | 'king';
export type PieceColorLong = 'white' | 'black';
export interface BoardPiece { id: string; type: PieceTypeLong; color: PieceColorLong; square: string; }

const TYPE_LONG: Record<string, PieceTypeLong> = {
  p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king',
};

/** Parse a FEN into the pieces currently on the board (id keyed by square). */
export function boardPieces(fen: string): BoardPiece[] {
  const c = new Chess(fen);
  const out: BoardPiece[] = [];
  for (const row of c.board()) {
    for (const cell of row) {
      if (!cell) continue;
      const type = TYPE_LONG[cell.type];
      const color: PieceColorLong = cell.color === 'w' ? 'white' : 'black';
      out.push({ id: `${color}-${type}-${cell.square}`, type, color, square: cell.square });
    }
  }
  return out;
}

/** Legal destination squares for the piece on `from`. */
export function legalTargets(fen: string, from: string): string[] {
  return legalMoves(fen).filter((m) => m.from === from).map((m) => m.to);
}

/** The UCI for a from→to move (handles promotion default to queen). */
export function findUci(fen: string, from: string, to: string): string | null {
  const m = legalMoves(fen).find((mv) => mv.from === from && mv.to === to);
  return m ? m.uci : null;
}

export function statusOf(fen: string): GameStatus {
  const c = new Chess(fen);
  if (c.isCheckmate()) return 'checkmate';
  if (c.isStalemate()) return 'stalemate';
  if (c.isDraw()) return 'draw';
  return 'active';
}
