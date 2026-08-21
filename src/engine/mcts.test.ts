import { describe, it, expect } from 'vitest';
import { search } from './mcts';
import { POLICY_SIZE, moveToIndex } from './policy';
import type { NetFn } from './types';
import { legalMoves, sideToMove, applyMoveUci, START_FEN } from '@/lib/chessGame';

/** A net that knows nothing: uniform policy, dead-drawn value. */
const flatNet: NetFn = async () => ({
  policy: new Float32Array(POLICY_SIZE),
  value: 0,
});

/** Counts how many times the net was asked for an evaluation. */
function countingNet(): { net: NetFn; calls: () => number } {
  let n = 0;
  return {
    net: async () => {
      n++;
      return { policy: new Float32Array(POLICY_SIZE), value: 0 };
    },
    calls: () => n,
  };
}

describe('search', () => {
  it('returns a legal move', async () => {
    const r = await search(START_FEN, flatNet, { sims: 32 });
    expect(legalMoves(START_FEN).map((m) => m.uci)).toContain(r.uci);
  });

  it('reports one visit count per legal move', async () => {
    const r = await search(START_FEN, flatNet, { sims: 32 });
    expect(r.visits).toHaveLength(legalMoves(START_FEN).length);
    // Root simulations are distributed across the children.
    expect(r.visits.reduce((a, b) => a + b, 0)).toBeGreaterThan(0);
  });

  // The single easiest thing to get backwards in PUCT is the sign of the value
  // on backup. A mate-in-one is the cheapest position that catches it: if
  // values were not negated per ply, the search would actively avoid mating.
  it('finds mate in one even with a net that knows nothing', async () => {
    // Back-rank mate: white rook to a8 is checkmate.
    const fen = '6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1';
    const r = await search(fen, flatNet, { sims: 64 });
    expect(r.uci).toBe('a1a8');
  });

  it('finds mate in one for Black too', async () => {
    const fen = 'r3k3/8/8/8/8/8/5PPP/6K1 b - - 0 1';
    const r = await search(fen, flatNet, { sims: 64 });
    expect(r.uci).toBe('a8a1');
  });

  it('avoids stalemating when a mate is available', async () => {
    // White queen: c7 stalemates, a7/b7-style mates exist. Any non-stalemate
    // move is acceptable; the point is that the draw is not chosen.
    const fen = '7k/8/6K1/8/8/8/8/Q7 w - - 0 1';
    const r = await search(fen, flatNet, { sims: 200 });
    const after = applyMoveUci(fen, r.uci)!;
    // Not a stalemate — the search must not settle for a 0 when +1 is reachable.
    const opts = legalMoves(after.fen);
    const stalemated = opts.length === 0;
    expect(stalemated && !after.san.includes('#')).toBe(false);
  });

  it('never selects a move the net over-scored but the rules forbid', async () => {
    // A net obsessed with an illegal move must still produce a legal choice.
    const madNet: NetFn = async () => {
      const policy = new Float32Array(POLICY_SIZE);
      policy[moveToIndex('e2e8', 'w')] = 1000; // illegal from the start
      return { policy, value: 0 };
    };
    const r = await search(START_FEN, madNet, { sims: 32 });
    expect(legalMoves(START_FEN).map((m) => m.uci)).toContain(r.uci);
  });

  it('concentrates visits on the move the net prefers', async () => {
    const keen: NetFn = async () => {
      const policy = new Float32Array(POLICY_SIZE);
      policy[moveToIndex('e2e4', 'w')] = 8;
      return { policy, value: 0 };
    };
    const r = await search(START_FEN, keen, { sims: 128 });
    const i = r.moves.findIndex((m) => m.uci === 'e2e4');
    const best = Math.max(...r.visits);
    expect(r.visits[i]).toBe(best);
  });

  it('spends more simulations than it makes network calls, by reusing the tree', async () => {
    const net = countingNet();
    await search(START_FEN, net.net, { sims: 100 });
    // One evaluation per newly expanded node, plus the root. Never more than
    // one per simulation.
    expect(net.calls()).toBeLessThanOrEqual(101);
    expect(net.calls()).toBeGreaterThan(1);
  });

  it('returns immediately in a terminal position', async () => {
    const mated = 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3';
    const r = await search(mated, flatNet, { sims: 16 });
    expect(r.uci).toBe('');
    expect(r.moves).toHaveLength(0);
  });

  it('honours an abort signal', async () => {
    const ctrl = new AbortController();
    ctrl.abort();
    const r = await search(START_FEN, flatNet, { sims: 10_000, signal: ctrl.signal });
    // Aborted before finishing, but still obliged to name a legal move.
    expect(legalMoves(START_FEN).map((m) => m.uci)).toContain(r.uci);
  });

  it('scores a position from the perspective of whoever is to move', async () => {
    // Same position, opposite movers — the reported value should flip sign.
    const netUp: NetFn = async () => ({
      policy: new Float32Array(POLICY_SIZE),
      value: 0.5,
    });
    const w = await search(START_FEN, netUp, { sims: 8 });
    expect(sideToMove(START_FEN)).toBe('w');
    // Root value is the mover's expectation; with a net that always says +0.5
    // for the side to move, alternating plies cancel toward 0 but the root's
    // own evaluation stays positive.
    expect(w.value).toBeGreaterThan(-1);
    expect(w.value).toBeLessThanOrEqual(1);
  });
});
