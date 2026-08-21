import { describe, it, expect } from 'vitest';
import { moveToIndex, indexToMove, POLICY_SIZE, maskPolicy } from './policy';
import { legalMoves, START_FEN } from '@/lib/chessGame';

describe('policy indexing', () => {
  it('is from*64 + to in oriented coordinates', () => {
    // e2e4 for White: from index 12 (e2), to index 28 (e4).
    expect(moveToIndex('e2e4', 'w')).toBe(12 * 64 + 28);
  });

  it('round-trips every legal move from the start position', () => {
    for (const m of legalMoves(START_FEN)) {
      const i = moveToIndex(m.uci, 'w');
      const back = indexToMove(i, 'w');
      expect(back).toBe(m.from + m.to);
    }
  });

  it('orients Black moves so they look like White moves', () => {
    // Black's e7e5 mirrors to White's e2e4.
    expect(moveToIndex('e7e5', 'b')).toBe(moveToIndex('e2e4', 'w'));
  });

  it('round-trips Black moves back to real squares', () => {
    expect(indexToMove(moveToIndex('g8f6', 'b'), 'b')).toBe('g8f6');
  });

  it('ignores the promotion suffix', () => {
    expect(moveToIndex('a7a8q', 'w')).toBe(moveToIndex('a7a8', 'w'));
  });

  it('stays inside the policy vector', () => {
    for (let i = 0; i < 64; i++) {
      for (let j = 0; j < 64; j++) {
        const idx = i * 64 + j;
        expect(idx).toBeLessThan(POLICY_SIZE);
      }
    }
  });
});

describe('maskPolicy', () => {
  const moves = legalMoves(START_FEN);

  it('returns one probability per legal move, summing to 1', () => {
    const raw = new Float32Array(POLICY_SIZE); // all zeros → uniform after softmax
    const probs = maskPolicy(raw, moves, 'w');
    expect(probs).toHaveLength(moves.length);
    const sum = probs.reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1, 5);
    for (const p of probs) expect(p).toBeCloseTo(1 / moves.length, 5);
  });

  it('concentrates on the move with the highest logit', () => {
    const raw = new Float32Array(POLICY_SIZE);
    raw[moveToIndex('e2e4', 'w')] = 10;
    const probs = maskPolicy(raw, moves, 'w');
    const best = moves.findIndex((m) => m.uci === 'e2e4');
    for (let i = 0; i < moves.length; i++) {
      if (i !== best) expect(probs[best]).toBeGreaterThan(probs[i]);
    }
  });

  it('never leaks probability to illegal moves', () => {
    // A huge logit on an illegal move must not affect the legal distribution.
    const raw = new Float32Array(POLICY_SIZE);
    raw[moveToIndex('e2e8', 'w')] = 100; // illegal from the start position
    const probs = maskPolicy(raw, moves, 'w');
    expect(probs.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 5);
    for (const p of probs) expect(Number.isFinite(p)).toBe(true);
  });

  it('falls back to uniform when every logit is -Infinity', () => {
    const raw = new Float32Array(POLICY_SIZE).fill(-Infinity);
    const probs = maskPolicy(raw, moves, 'w');
    expect(probs.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 5);
  });
});
