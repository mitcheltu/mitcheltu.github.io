// Move ↔ policy index, and masking raw logits down to the legal moves.
//
// The policy head emits 4096 logits indexed `from * 64 + to`, in the mover's
// oriented frame (see encode.ts). Promotion is always assumed to be to a queen.
//
// The alternative — Leela's 1968-entry move table — represents underpromotions
// exactly, but needs a byte-identical generated table in both Python and
// TypeScript, and a drift between them fails silently. Underpromotion is well
// under 0.1% of human moves. `from * 64 + to` needs no shared table at all.
// See docs/specs/2026-08-20-chess-policy-value-engine-design.md §5.

import type { LegalMove } from '@/lib/chessGame';
import { orient, squareToIndex, indexToSquare, type Side } from './encode';

export const POLICY_SIZE = 64 * 64; // 4096

/** UCI (with or without a promotion suffix) → policy index. */
export function moveToIndex(uci: string, mover: Side): number {
  const from = orient(squareToIndex(uci.slice(0, 2)), mover);
  const to = orient(squareToIndex(uci.slice(2, 4)), mover);
  return from * 64 + to;
}

/** Policy index → the real-board 'from'+'to' squares. No promotion suffix. */
export function indexToMove(index: number, mover: Side): string {
  const from = orient((index / 64) | 0, mover);
  const to = orient(index % 64, mover);
  return indexToSquare(from) + indexToSquare(to);
}

/**
 * Softmax the raw logits over just the legal moves.
 *
 * Masking before the softmax rather than after is what makes an illegal move
 * unselectable no matter what the net says: an index outside `moves` never
 * enters the normalisation, so it cannot hold probability. Returns one
 * probability per entry of `moves`, in the same order.
 */
export function maskPolicy(
  logits: Float32Array,
  moves: readonly LegalMove[],
  mover: Side,
): number[] {
  if (moves.length === 0) return [];

  const raw = moves.map((m) => {
    const v = logits[moveToIndex(m.uci, mover)];
    return Number.isFinite(v) ? v : -Infinity;
  });

  const max = Math.max(...raw);
  // Every legal move scored -Infinity (a broken or absent net): fall back to
  // uniform rather than emitting NaNs that would poison the whole search.
  if (!Number.isFinite(max)) return moves.map(() => 1 / moves.length);

  let total = 0;
  const exps = raw.map((v) => {
    const e = v === -Infinity ? 0 : Math.exp(v - max);
    total += e;
    return e;
  });

  if (total === 0) return moves.map(() => 1 / moves.length);
  return exps.map((e) => e / total);
}
