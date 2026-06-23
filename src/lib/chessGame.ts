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

export function statusOf(fen: string): GameStatus {
  const c = new Chess(fen);
  if (c.isCheckmate()) return 'checkmate';
  if (c.isStalemate()) return 'stalemate';
  if (c.isDraw()) return 'draw';
  return 'active';
}
