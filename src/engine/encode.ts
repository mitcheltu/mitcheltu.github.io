// FEN → network input planes. Pure: no chess.js, no DOM, no async.
//
// MCTS calls this once per expanded leaf — hundreds of times per move — so it
// parses the FEN string directly rather than constructing a chess.js board.
// Nothing here needs move generation, only the position as written.
//
// The encoding is a contract shared with the training notebook. If the two ever
// disagree the engine plays legal but senseless moves and nothing errors, so
// `chess-fixtures.json` (emitted by the notebook) pins it down from both sides.
// See docs/specs/2026-08-20-chess-policy-value-engine-design.md §4.

export type Side = 'w' | 'b';

export const PLANES = 19;
export const PLANE_SIZE = 64;
export const INPUT_SIZE = PLANES * PLANE_SIZE; // 1216

/** Plane layout, mover-relative. */
export const PLANE = {
  /** 0-5: mover's pawn, knight, bishop, rook, queen, king. */
  OWN: 0,
  /** 6-11: opponent's, same order. */
  OPP: 6,
  OWN_CASTLE_K: 12,
  OWN_CASTLE_Q: 13,
  OPP_CASTLE_K: 14,
  OPP_CASTLE_Q: 15,
  EN_PASSANT: 16,
  HALFMOVE: 17,
  CONSTANT: 18,
} as const;

/** Piece letters in plane order. */
const PIECE_ORDER = 'pnbrqk';
const FILES = 'abcdefgh';

/** 'a1' → 0, 'h8' → 63. Rank-major, so index = rank * 8 + file. */
export function squareToIndex(sq: string): number {
  return (Number(sq[1]) - 1) * 8 + FILES.indexOf(sq[0]);
}

export function indexToSquare(index: number): string {
  return FILES[index % 8] + String(((index / 8) | 0) + 1);
}

/**
 * Rotate a square into the mover's frame, so the side to move always has its
 * back rank at the bottom and the net only ever learns to play White.
 *
 * A rank mirror, not a full 180° rotation: files are left alone, which keeps
 * the king on the e-file and castling structurally identical for both colours.
 * The function is its own inverse, so it also un-orients.
 */
export function orient(index: number, mover: Side): number {
  if (mover === 'w') return index;
  return (7 - ((index / 8) | 0)) * 8 + (index % 8);
}

/** Longest halfmove clock that still maps below the plane's ceiling. */
const HALFMOVE_SCALE = 100;

export function encodeFen(fen: string): Float32Array {
  const [placement, sideField, castling, ep, halfmove] = fen.split(' ');
  const mover: Side = sideField === 'b' ? 'b' : 'w';
  const out = new Float32Array(INPUT_SIZE);

  // Piece placement is written from rank 8 down to rank 1.
  let rank = 7;
  let file = 0;
  for (let i = 0; i < placement.length; i++) {
    const ch = placement[i];
    if (ch === '/') {
      rank--;
      file = 0;
      continue;
    }
    if (ch >= '1' && ch <= '8') {
      file += ch.charCodeAt(0) - 48;
      continue;
    }
    const lower = ch.toLowerCase();
    const type = PIECE_ORDER.indexOf(lower);
    if (type >= 0) {
      const color: Side = ch === lower ? 'b' : 'w';
      const plane = (color === mover ? PLANE.OWN : PLANE.OPP) + type;
      out[plane * PLANE_SIZE + orient(rank * 8 + file, mover)] = 1;
    }
    file++;
  }

  // Castling rights, as uniform planes. Written from the mover's point of view
  // so "my kingside" is always plane 12 whichever colour is playing.
  const rights = castling ?? '-';
  const own = mover === 'w' ? ['K', 'Q'] : ['k', 'q'];
  const opp = mover === 'w' ? ['k', 'q'] : ['K', 'Q'];
  fillPlane(out, PLANE.OWN_CASTLE_K, rights.includes(own[0]) ? 1 : 0);
  fillPlane(out, PLANE.OWN_CASTLE_Q, rights.includes(own[1]) ? 1 : 0);
  fillPlane(out, PLANE.OPP_CASTLE_K, rights.includes(opp[0]) ? 1 : 0);
  fillPlane(out, PLANE.OPP_CASTLE_Q, rights.includes(opp[1]) ? 1 : 0);

  if (ep && ep !== '-' && ep.length === 2) {
    out[PLANE.EN_PASSANT * PLANE_SIZE + orient(squareToIndex(ep), mover)] = 1;
  }

  // Clamped, because a FEN can carry any number and an unbounded input would
  // dominate the first convolution.
  const clock = Math.min(1, (Number(halfmove) || 0) / HALFMOVE_SCALE);
  fillPlane(out, PLANE.HALFMOVE, clock);

  // Constant plane: gives padded convolutions a way to tell the board edge from
  // empty space.
  fillPlane(out, PLANE.CONSTANT, 1);

  return out;
}

function fillPlane(out: Float32Array, plane: number, value: number) {
  if (value === 0) return; // already zero
  out.fill(value, plane * PLANE_SIZE, (plane + 1) * PLANE_SIZE);
}
