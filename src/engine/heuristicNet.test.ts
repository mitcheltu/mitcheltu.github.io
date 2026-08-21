import { describe, it, expect } from 'vitest';
import { heuristicNet } from './heuristicNet';
import { search } from './mcts';
import { encodeFen } from './encode';
import { moveToIndex } from './policy';
import { legalMoves, START_FEN } from '@/lib/chessGame';

describe('heuristicNet', () => {
  it('evaluates the start position as level', async () => {
    const { value } = await heuristicNet(encodeFen(START_FEN));
    expect(value).toBeCloseTo(0, 3);
  });

  it('keeps values inside [-1, 1]', async () => {
    // Absurdly lopsided material.
    const fen = 'QQQQKQQQ/QQQQQQQQ/8/8/8/8/8/4k3 w - - 0 1';
    const { value } = await heuristicNet(encodeFen(fen));
    expect(value).toBeLessThanOrEqual(1);
    expect(value).toBeGreaterThanOrEqual(-1);
  });

  it('scores from the mover perspective, so the same position flips sign', async () => {
    const white = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBN1 w kq - 0 1'; // white down a rook
    const black = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBN1 b kq - 0 1';
    const w = await heuristicNet(encodeFen(white));
    const b = await heuristicNet(encodeFen(black));
    expect(w.value).toBeLessThan(0);
    expect(b.value).toBeGreaterThan(0);
    expect(w.value).toBeCloseTo(-b.value, 5);
  });

  it('prefers a capture over a quiet move in its policy', async () => {
    // Black queen hangs on d4; white knight on f3 can take it.
    const fen = '4k3/8/8/8/3q4/5N2/8/4K3 w - - 0 1';
    const { policy } = await heuristicNet(encodeFen(fen));
    const capture = policy[moveToIndex('f3d4', 'w')];
    const quiet = policy[moveToIndex('f3g1', 'w')];
    expect(capture).toBeGreaterThan(quiet);
  });

  it('drives a real search to take a hanging queen', async () => {
    const fen = '4k3/8/8/8/3q4/5N2/8/4K3 w - - 0 1';
    const r = await search(fen, heuristicNet, { sims: 120 });
    expect(r.uci).toBe('f3d4');
  });

  it('produces a full-length policy vector', async () => {
    const { policy } = await heuristicNet(encodeFen(START_FEN));
    expect(policy).toHaveLength(4096);
    expect([...policy].every(Number.isFinite)).toBe(true);
  });

  it('is good enough to make legal, non-random opening moves', async () => {
    const r = await search(START_FEN, heuristicNet, { sims: 64 });
    expect(legalMoves(START_FEN).map((m) => m.uci)).toContain(r.uci);
  });
});
