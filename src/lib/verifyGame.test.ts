import { describe, it, expect } from 'vitest';
import { verifyWin, MAX_MOVES } from './verifyGame';

/** 1.f3 e5 2.g4 Qh4# — the engine, playing White, is mated. */
const FOOLS_MATE = ['f2f3', 'e7e5', 'g2g4', 'd8h4'];

/** 1.e4 e5 2.Bc4 Nc6 3.Qh5 Nf6 4.Qxf7# — the engine, playing Black, is mated. */
const SCHOLARS_MATE = ['e2e4', 'e7e5', 'f1c4', 'b8c6', 'd1h5', 'g8f6', 'h5f7'];

describe('verifyWin', () => {
  it('accepts a genuine win against a White engine', () => {
    expect(verifyWin({ moves: FOOLS_MATE, engineColor: 'w' })).toEqual({ ok: true });
  });

  it('accepts a genuine win against a Black engine', () => {
    expect(verifyWin({ moves: SCHOLARS_MATE, engineColor: 'b' })).toEqual({ ok: true });
  });

  it('rejects a win claimed against the wrong colour', () => {
    // The player mated White, but claims the engine was Black — i.e. claims
    // credit for the engine's own win.
    const r = verifyWin({ moves: FOOLS_MATE, engineColor: 'b' });
    expect(r.ok).toBe(false);
  });

  it('rejects an illegal move', () => {
    const r = verifyWin({ moves: ['e2e4', 'e7e5', 'e4e6'], engineColor: 'b' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/legal/i);
  });

  it('rejects a game that is not checkmate', () => {
    const r = verifyWin({ moves: ['e2e4', 'e7e5'], engineColor: 'b' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/checkmate/i);
  });

  it('rejects a stalemate as a win', () => {
    // Reaching a stalemate is a draw, not a victory.
    const stalemate = [
      'e2e3', 'a7a5', 'd1h5', 'a8a6', 'h5a5', 'h7h5', 'a5c7', 'a6h6',
      'h2h4', 'f7f6', 'c7d7', 'e8f7', 'd7b7', 'd8d3', 'b7b8', 'd3h7',
      'b8c8', 'f7g6', 'c8e6',
    ];
    const r = verifyWin({ moves: stalemate, engineColor: 'b' });
    expect(r.ok).toBe(false);
  });

  it('rejects an empty game', () => {
    expect(verifyWin({ moves: [], engineColor: 'b' }).ok).toBe(false);
  });

  it('rejects an over-long game without replaying it', () => {
    const many = new Array(MAX_MOVES + 1).fill('e2e4');
    const r = verifyWin({ moves: many, engineColor: 'b' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/too long/i);
  });

  it('rejects malformed payloads', () => {
    expect(verifyWin(null).ok).toBe(false);
    expect(verifyWin({}).ok).toBe(false);
    expect(verifyWin({ moves: 'e2e4', engineColor: 'b' }).ok).toBe(false);
    expect(verifyWin({ moves: [1, 2], engineColor: 'b' }).ok).toBe(false);
    expect(verifyWin({ moves: FOOLS_MATE, engineColor: 'x' }).ok).toBe(false);
    expect(verifyWin({ moves: FOOLS_MATE }).ok).toBe(false);
  });

  it('rejects a move string that is not UCI-shaped', () => {
    expect(verifyWin({ moves: ['e2'], engineColor: 'b' }).ok).toBe(false);
    expect(verifyWin({ moves: ['<script>'], engineColor: 'b' }).ok).toBe(false);
  });
});
