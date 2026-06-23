import { describe, it, expect } from 'vitest';
import { seedGame, applyMove } from './gameTransition';

describe('gameTransition', () => {
  it('seeds an active game from the start position', () => {
    const g = seedGame('g1');
    expect(g.status).toBe('active');
    expect(g.ply).toBe(0);
    expect(g.moves).toHaveLength(0);
  });
  it('applies a legal move at the expected ply', () => {
    const g = seedGame('g1');
    const r = applyMove(g, { ply: 0, uci: 'e2e4', playerName: 'Mitch' });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.game.ply).toBe(1);
      expect(r.game.moves[0]).toMatchObject({ san: 'e4', playerName: 'Mitch' });
      expect(r.finished).toBeUndefined();
    }
  });
  it('rejects a stale ply (someone already moved)', () => {
    const g = seedGame('g1');
    const r = applyMove(g, { ply: 5, uci: 'e2e4', playerName: 'x' });
    expect(r.ok).toBe(false);
  });
  it('rejects an illegal move', () => {
    const g = seedGame('g1');
    const r = applyMove(g, { ply: 0, uci: 'e2e5', playerName: 'x' });
    expect(r.ok).toBe(false);
  });
});
