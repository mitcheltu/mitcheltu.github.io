import { describe, it, expect } from 'vitest';
import { startPosition } from './startPosition';

describe('startPosition', () => {
  it('has 32 pieces with unique ids', () => {
    expect(startPosition).toHaveLength(32);
    const ids = new Set(startPosition.map(p => p.id));
    expect(ids.size).toBe(32);
  });
  it('has 8 white pawns on rank 2', () => {
    const wp = startPosition.filter(p => p.type === 'pawn' && p.color === 'white');
    expect(wp).toHaveLength(8);
    expect(wp.every(p => p.square[1] === '2')).toBe(true);
  });
  it('places the white king on e1', () => {
    const k = startPosition.find(p => p.type === 'king' && p.color === 'white');
    expect(k?.square).toBe('e1');
  });
});
