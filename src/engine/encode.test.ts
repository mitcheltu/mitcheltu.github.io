import { describe, it, expect } from 'vitest';
import {
  encodeFen,
  orient,
  squareToIndex,
  indexToSquare,
  INPUT_SIZE,
  PLANE_SIZE,
} from './encode';
import { START_FEN } from '@/lib/chessGame';

/** Read plane `p` at algebraic square `sq`, from the mover's oriented view. */
function at(planes: Float32Array, p: number, sq: string, mover: 'w' | 'b') {
  return planes[p * PLANE_SIZE + orient(squareToIndex(sq), mover)];
}

describe('square indexing', () => {
  it('maps a1 to 0 and h8 to 63', () => {
    expect(squareToIndex('a1')).toBe(0);
    expect(squareToIndex('h8')).toBe(63);
  });

  it('round-trips every square', () => {
    for (let i = 0; i < 64; i++) {
      expect(squareToIndex(indexToSquare(i))).toBe(i);
    }
  });

  it('orients as a rank mirror that is its own inverse', () => {
    // White is unchanged; Black flips ranks but never files.
    expect(orient(squareToIndex('e2'), 'w')).toBe(squareToIndex('e2'));
    expect(orient(squareToIndex('e2'), 'b')).toBe(squareToIndex('e7'));
    expect(orient(orient(squareToIndex('a1'), 'b'), 'b')).toBe(squareToIndex('a1'));
  });
});

describe('encodeFen', () => {
  it('produces the fixed input size', () => {
    expect(encodeFen(START_FEN)).toHaveLength(INPUT_SIZE);
  });

  it('places the mover pieces in planes 0-5 and the opponent in 6-11', () => {
    const p = encodeFen(START_FEN);
    // White to move: own pawn on e2, own king on e1, enemy king on e8.
    expect(at(p, 0, 'e2', 'w')).toBe(1); // pawn
    expect(at(p, 5, 'e1', 'w')).toBe(1); // king
    expect(at(p, 11, 'e8', 'w')).toBe(1); // enemy king
    expect(at(p, 0, 'e4', 'w')).toBe(0); // empty square
  });

  it('orients so the mover always looks up the board', () => {
    // Same structural position, Black to move: after 1.e4 e5 2.Nf3, Black's
    // own king should sit on the mover-relative equivalent of e1.
    const blackToMove =
      'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2';
    const p = encodeFen(blackToMove);
    // Black king is on e8; oriented for Black that is index of e1.
    expect(p[5 * PLANE_SIZE + squareToIndex('e1')]).toBe(1);
    // Black's own pawns sit on the second rank of the oriented board.
    expect(p[0 * PLANE_SIZE + squareToIndex('d2')]).toBe(1);
  });

  it('encodes castling rights as uniform planes from the mover view', () => {
    const p = encodeFen(START_FEN);
    for (const plane of [12, 13, 14, 15]) {
      expect(p[plane * PLANE_SIZE]).toBe(1);
      expect(p[plane * PLANE_SIZE + 63]).toBe(1);
    }
    // Only Black may castle, and Black is to move → own rights set, opponent's clear.
    const q = encodeFen('4k2r/8/8/8/8/8/8/4K3 b k - 0 1');
    expect(q[12 * PLANE_SIZE]).toBe(1); // own kingside
    expect(q[13 * PLANE_SIZE]).toBe(0); // own queenside
    expect(q[14 * PLANE_SIZE]).toBe(0); // opponent kingside
    expect(q[15 * PLANE_SIZE]).toBe(0);
  });

  it('marks the en passant square, oriented', () => {
    const fen = 'rnbqkbnr/pppp1ppp/8/4p3/8/8/PPPPPPPP/RNBQKBNR w KQkq e6 0 2';
    const p = encodeFen(fen);
    expect(at(p, 16, 'e6', 'w')).toBe(1);
    // exactly one square set
    let n = 0;
    for (let i = 0; i < PLANE_SIZE; i++) if (p[16 * PLANE_SIZE + i] > 0) n++;
    expect(n).toBe(1);
  });

  it('leaves the en passant plane empty when there is no target', () => {
    const p = encodeFen(START_FEN);
    for (let i = 0; i < PLANE_SIZE; i++) {
      expect(p[16 * PLANE_SIZE + i]).toBe(0);
    }
  });

  it('scales the halfmove clock and keeps plane 18 constant', () => {
    const p = encodeFen('4k3/8/8/8/8/8/8/4K3 w - - 50 80');
    expect(p[17 * PLANE_SIZE]).toBeCloseTo(0.5);
    expect(p[18 * PLANE_SIZE]).toBe(1);
    expect(p[18 * PLANE_SIZE + 63]).toBe(1);
  });

  it('clamps an absurd halfmove clock to 1', () => {
    const p = encodeFen('4k3/8/8/8/8/8/8/4K3 w - - 999 500');
    expect(p[17 * PLANE_SIZE]).toBe(1);
  });
});
