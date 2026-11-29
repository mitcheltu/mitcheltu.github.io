import type { BoardPiece } from './chessGame';

/**
 * What changed between two positions: which pieces moved where (both the king
 * and the rook when castling), and which were taken. A promotion arrives as a
 * new piece type, so it is matched back to the pawn it came from. Pure.
 */
export function diffPositions(before: BoardPiece[], after: BoardPiece[]) {
  const key = (p: BoardPiece) => `${p.color}-${p.type}-${p.square}`;
  const had = new Set(before.map(key)), has = new Set(after.map(key));
  const gone = before.filter((p) => !has.has(key(p)));
  const came = after.filter((p) => !had.has(key(p)));
  const moves: { from: string; to: string }[] = [];
  for (const p of came) {
    const i = gone.findIndex((g) => g.color === p.color && g.type === p.type);
    const j = i >= 0 ? i : gone.findIndex((g) => g.color === p.color && g.type === 'pawn');
    if (j < 0) continue;
    moves.push({ from: gone[j].square, to: p.square });
    gone.splice(j, 1);
  }
  return { moves, captured: gone };
}
