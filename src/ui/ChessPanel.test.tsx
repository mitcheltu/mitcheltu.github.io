import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { useExperience } from '@/state/experienceStore';

vi.mock('./chess/useChessGame', () => ({
  useChessGame: () => ({
    game: { id: 'g1', fen: 'startpos', ply: 0, status: 'active', moves: [] },
    error: null, movedThisLoad: false, submit: vi.fn(), refresh: vi.fn(),
  }),
}));
// chessGame helpers are used to list legal moves + side to move; stub them.
vi.mock('@/lib/chessGame', () => ({
  legalMoves: () => [
    { uci: 'e2e4', san: 'e4', from: 'e2', to: 'e4' },
    { uci: 'd2d4', san: 'd4', from: 'd2', to: 'd4' },
  ],
  sideToMove: () => 'w',
}));

import { ChessPanel } from './ChessPanel';

describe('ChessPanel', () => {
  beforeEach(() => {
    useExperience.getState().reset();
    useExperience.getState().enter();
    useExperience.getState().focusChess();
  });

  it('shows whose turn and the legal moves in CHESS_FOCUS', () => {
    render(<ChessPanel />);
    expect(screen.getByText(/white to move/i)).toBeInTheDocument();
    expect(screen.getByText('e4')).toBeInTheDocument();
    expect(screen.getByText('d4')).toBeInTheDocument();
  });
});
