// The Python↔TypeScript guard.
//
// `chess-fixtures.json` is emitted by notebooks/train-chess-policy-value.ipynb from the same
// encode/index functions that build every training label. If this file and encode.ts ever
// disagree, the net was trained on a board that isn't the one we hand it, and the engine
// plays legal but senseless moves without anything throwing.
//
// See docs/specs/2026-08-20-chess-policy-value-engine-design.md §3.

import { describe, expect, it } from 'vitest';
import fixtures from './chess-fixtures.json';
import { encodeFen, INPUT_SIZE, PLANES, PLANE_SIZE, type Side } from './encode';
import { moveToIndex, indexToMove, POLICY_SIZE } from './policy';

describe('chess-fixtures.json', () => {
  it('agrees with this build about the tensor shape', () => {
    expect(fixtures.planes).toBe(PLANES);
    expect(fixtures.planeSize).toBe(PLANE_SIZE);
    expect(fixtures.inputSize).toBe(INPUT_SIZE);
    expect(fixtures.policySize).toBe(POLICY_SIZE);
  });

  for (const pos of fixtures.positions) {
    describe(pos.name, () => {
      it('encodes to the planes the notebook recorded', () => {
        // Rebuilt the way the notebook documents it: uniform planes fill all 64
        // squares, sparse triples are the one-hot entries.
        const expected = new Float32Array(INPUT_SIZE);
        for (const [plane, value] of pos.uniform) {
          expected.fill(value, plane * PLANE_SIZE, (plane + 1) * PLANE_SIZE);
        }
        for (const [plane, rank, file] of pos.sparse) {
          expected[plane * PLANE_SIZE + rank * 8 + file] = 1;
        }

        expect(Array.from(encodeFen(pos.fen))).toEqual(Array.from(expected));
      });

      it('maps its moves to the policy indices the net was trained on', () => {
        for (const move of pos.moves) {
          expect(moveToIndex(move.uci, pos.mover as Side)).toBe(move.index);
          expect(indexToMove(move.index, pos.mover as Side)).toBe(move.back);
        }
      });
    });
  }
});
