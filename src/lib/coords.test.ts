import { describe, it, expect } from 'vitest';
import { squareToWorld, worldToSquare, fileOf, rankOf, isSquare } from './coords';

describe('coords', () => {
  it('maps corners symmetrically about origin', () => {
    expect(squareToWorld('a1')).toEqual({ x: -3.5, y: 0, z: -3.5 });
    expect(squareToWorld('h8')).toEqual({ x: 3.5, y: 0, z: 3.5 });
  });
  it('round-trips square -> world -> square', () => {
    for (const sq of ['a1', 'd4', 'e2', 'h8', 'c7']) {
      const w = squareToWorld(sq as any);
      expect(worldToSquare(w.x, w.z)).toBe(sq);
    }
  });
  it('parses file and rank', () => {
    expect(fileOf('c5')).toBe(2);
    expect(rankOf('c5')).toBe(4);
  });
  it('validates square strings', () => {
    expect(isSquare('a1')).toBe(true);
    expect(isSquare('i9')).toBe(false);
    expect(isSquare('a')).toBe(false);
  });
});
