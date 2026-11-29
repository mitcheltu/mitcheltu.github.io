import { describe, expect, it } from 'vitest';
import { diffPositions } from './boardDiff';
import { applyMoveUci, boardPieces, START_FEN } from './chessGame';
import { chessPose } from '@/scene/cameraPoses';
import { CHESS } from '@/scene/worldLayout';

const play = (fen: string, ...ucis: string[]) => ucis.reduce((f, u) => applyMoveUci(f, u)!.fen, fen);
const step = (fen: string, uci: string) => diffPositions(boardPieces(fen), boardPieces(play(fen, uci)));

describe('diffPositions', () => {
  it('finds a plain move', () => {
    expect(step(START_FEN, 'e2e4')).toEqual({ moves: [{ from: 'e2', to: 'e4' }], captured: [] });
  });

  it('finds a capture', () => {
    const fen = play(START_FEN, 'e2e4', 'd7d5');
    const d = step(fen, 'e4d5');
    expect(d.moves).toEqual([{ from: 'e4', to: 'd5' }]);
    expect(d.captured.map((p) => p.square)).toEqual(['d5']);
  });

  it('moves both king and rook when castling', () => {
    const fen = play(START_FEN, 'e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6');
    const d = step(fen, 'e1g1');
    expect(d.moves).toEqual(expect.arrayContaining([{ from: 'e1', to: 'g1' }, { from: 'h1', to: 'f1' }]));
    expect(d.captured).toEqual([]);
  });

  it('carries a promoting pawn to its new piece', () => {
    const d = step('8/4P3/8/8/8/8/k7/7K w - - 0 1', 'e7e8q');
    expect(d.moves).toEqual([{ from: 'e7', to: 'e8' }]);
  });
});

describe('chess seat', () => {
  it('sits White on the rank-1 side and Black opposite, both looking at the board', () => {
    const w = chessPose('w'), b = chessPose('b');
    expect(w[2]).toBeLessThan(CHESS.z);
    expect(b[2]).toBeGreaterThan(CHESS.z);
    expect(w[1]).toBeGreaterThan(w[4]);
  });
});
