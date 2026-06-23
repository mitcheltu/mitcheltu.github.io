import { describe, it, expect } from 'vitest';
import { START_FEN, legalMoves, sideToMove, applyMoveUci, statusOf, boardPieces, legalTargets, findUci } from './chessGame';

describe('chessGame', () => {
  it('has 20 legal moves and white to move at start', () => {
    expect(legalMoves(START_FEN)).toHaveLength(20);
    expect(sideToMove(START_FEN)).toBe('w');
  });
  it('applies a legal UCI move and returns SAN + new fen', () => {
    const r = applyMoveUci(START_FEN, 'e2e4');
    expect(r?.san).toBe('e4');
    expect(r?.fen).not.toBe(START_FEN);
    expect(sideToMove(r!.fen)).toBe('b');
  });
  it('rejects an illegal move', () => {
    expect(applyMoveUci(START_FEN, 'e2e5')).toBeNull();
  });
  it('detects status', () => {
    expect(statusOf(START_FEN)).toBe('active');
    // White is checkmated (fool's-mate style position), white to move.
    const mated = 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3';
    expect(statusOf(mated)).toBe('checkmate');
  });
  it('boardPieces parses the start position', () => {
    const pieces = boardPieces(START_FEN);
    expect(pieces).toHaveLength(32);
    expect(pieces.find((p) => p.type === 'king' && p.color === 'white')?.square).toBe('e1');
    expect(pieces.filter((p) => p.type === 'pawn' && p.color === 'white')).toHaveLength(8);
  });
  it('legalTargets + findUci work for the e2 pawn', () => {
    expect(legalTargets(START_FEN, 'e2').sort()).toEqual(['e3', 'e4']);
    expect(findUci(START_FEN, 'e2', 'e4')).toBe('e2e4');
    expect(findUci(START_FEN, 'e2', 'e5')).toBeNull();
  });
});
