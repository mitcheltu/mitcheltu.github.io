// The fallback brain: a NetFn with no network in it.
//
// The trained model does not exist until the Kaggle notebook has been run, and
// a missing or corrupt .onnx file must never take chess down with it. This
// implements the same one-line `NetFn` contract using nothing but the input
// planes, so MCTS cannot tell the difference and the site is playable from the
// first commit.
//
// It reads *only* the encoded planes — not the FEN — on purpose. That keeps it
// honest to the interface the real net has to satisfy, and it means the search
// path is identical whichever brain is installed.
//
// See docs/specs/2026-08-20-chess-policy-value-engine-design.md §10.

import { PLANE, PLANE_SIZE } from './encode';
import { POLICY_SIZE } from './policy';
import type { Evaluation, NetFn } from './types';

/** Centipawn-ish material values, in plane order: P N B R Q K. */
const VALUES = [1, 3, 3.25, 5, 9, 0];

/** Material advantage that maps to a near-certain win, for squashing. */
const DECISIVE = 10;

/**
 * Squares near the middle are worth more, as a 0…1 field. Crude, but enough to
 * stop the fallback shuffling rooks along the back rank forever.
 */
const CENTRALITY = (() => {
  const t = new Float32Array(PLANE_SIZE);
  for (let i = 0; i < PLANE_SIZE; i++) {
    const file = i % 8;
    const rank = (i / 8) | 0;
    const dx = Math.abs(file - 3.5);
    const dy = Math.abs(rank - 3.5);
    t[i] = 1 - (dx + dy) / 7;
  }
  return t;
})();

function ownAt(planes: Float32Array, square: number): number {
  for (let p = 0; p < 6; p++) {
    if (planes[(PLANE.OWN + p) * PLANE_SIZE + square] > 0) return p;
  }
  return -1;
}

function oppAt(planes: Float32Array, square: number): number {
  for (let p = 0; p < 6; p++) {
    if (planes[(PLANE.OPP + p) * PLANE_SIZE + square] > 0) return p;
  }
  return -1;
}

/** Material balance from the mover's perspective, squashed into (-1, 1). */
export function heuristicValue(planes: Float32Array): number {
  let balance = 0;
  for (let sq = 0; sq < PLANE_SIZE; sq++) {
    const own = ownAt(planes, sq);
    if (own >= 0) {
      balance += VALUES[own] + 0.05 * CENTRALITY[sq];
      continue;
    }
    const opp = oppAt(planes, sq);
    if (opp >= 0) balance -= VALUES[opp] + 0.05 * CENTRALITY[sq];
  }
  return Math.tanh(balance / DECISIVE);
}

/**
 * Move-ordering logits over all 4096 from→to pairs.
 *
 * Legality is not this function's job — `maskPolicy` discards every index that
 * is not a legal move, so a generous, rules-free scoring is safe here. It
 * rewards capturing the most valuable thing available and moving toward the
 * centre, which is enough structure for PUCT to search something sensible.
 */
export function heuristicPolicy(planes: Float32Array): Float32Array {
  const logits = new Float32Array(POLICY_SIZE);

  // Precompute what stands on each square, so the 4096-entry loop stays cheap.
  const own = new Int8Array(PLANE_SIZE);
  const opp = new Int8Array(PLANE_SIZE);
  for (let sq = 0; sq < PLANE_SIZE; sq++) {
    own[sq] = ownAt(planes, sq);
    opp[sq] = oppAt(planes, sq);
  }

  for (let from = 0; from < PLANE_SIZE; from++) {
    if (own[from] < 0) continue; // no piece of ours to move
    const attackerValue = VALUES[own[from]];
    for (let to = 0; to < PLANE_SIZE; to++) {
      if (own[to] >= 0) continue; // never onto our own piece
      let score = CENTRALITY[to];
      const victim = opp[to];
      if (victim >= 0) {
        // MVV-LVA: take the biggest thing with the smallest piece.
        score += 3 + VALUES[victim] - attackerValue * 0.1;
      }
      logits[from * 64 + to] = score;
    }
  }

  return logits;
}

export const heuristicNet: NetFn = async (planes): Promise<Evaluation> => ({
  policy: heuristicPolicy(planes),
  value: heuristicValue(planes),
});
