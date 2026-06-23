import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { useExperience } from '@/state/experienceStore';
import { useChessStore } from '@/state/chessStore';
import { START_FEN } from '@/lib/chessGame';
import { ChessPanel } from './ChessPanel';

beforeEach(() => {
  useExperience.getState().reset();
  useExperience.getState().enter();
  useExperience.getState().focusChess();
  useChessStore.setState({
    game: { id: 'g1', fen: START_FEN, ply: 0, status: 'active', moves: [] },
    error: null, movedThisLoad: false, pending: null,
  });
});

describe('ChessPanel', () => {
  it('shows whose turn it is in CHESS_FOCUS', () => {
    render(<ChessPanel />);
    expect(screen.getByText(/white to move/i)).toBeInTheDocument();
    expect(screen.getByText(/drag a piece/i)).toBeInTheDocument();
  });
  it('shows the confirm controls when a move is pending', () => {
    useChessStore.setState({ pending: { from: 'e2', to: 'e4', uci: 'e2e4' } });
    render(<ChessPanel />);
    expect(screen.getByText(/e2 → e4/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /make move/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /back/i })).toBeInTheDocument();
  });
});
