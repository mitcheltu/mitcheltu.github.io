import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ChessMatch } from './ChessMatch';
import { useExperience } from '@/state/experienceStore';
import { useMatch } from '@/state/matchStore';

vi.mock('@/engine/engineClient', () => ({
  requestMove: vi.fn(() => new Promise(() => {})),
  cancelMove: vi.fn(),
  disposeEngine: vi.fn(),
}));

function sitDown() {
  act(() => {
    useExperience.getState().enter();
    useExperience.getState().focus('chess');
  });
}

/** Put the store in a state the UI would otherwise take a whole game to reach. */
function setMatch(patch: Partial<ReturnType<typeof useMatch.getState>>) {
  act(() => {
    useMatch.setState(patch);
  });
}

describe('ChessMatch', () => {
  beforeEach(() => {
    act(() => {
      useExperience.getState().reset();
      useMatch.getState().abandon();
    });
  });

  it('shows nothing before a match has begun', () => {
    sitDown();
    render(<ChessMatch />);
    expect(screen.queryByTestId('chess-match')).toBeNull();
  });

  it('says whose turn it is', () => {
    sitDown();
    render(<ChessMatch />);
    setMatch({ stage: 'PLAYING', playerColor: 'w' });

    expect(screen.getByTestId('chess-match')).toHaveTextContent(/your move/i);
  });

  it('reports which brain is playing, so a missing model is visible', () => {
    sitDown();
    render(<ChessMatch />);
    setMatch({ stage: 'PLAYING', netKind: 'heuristic' });

    expect(screen.getByTestId('chess-match')).toHaveTextContent(/fallback/i);

    setMatch({ netKind: 'neural' });
    expect(screen.getByTestId('chess-match')).toHaveTextContent(/neural net/i);
  });

  it('offers the leaderboard only after a win', () => {
    sitDown();
    render(<ChessMatch />);

    setMatch({ stage: 'OVER', result: 'loss', canSubmit: false });
    expect(screen.queryByRole('button', { name: /post|sign/i })).toBeNull();

    setMatch({ stage: 'OVER', result: 'win', canSubmit: true });
    expect(screen.getByRole('button', { name: /post|sign/i })).toBeInTheDocument();
  });

  it('submits the typed name', () => {
    const submit = vi.fn();
    sitDown();
    render(<ChessMatch />);
    setMatch({ stage: 'OVER', result: 'win', canSubmit: true, submit });

    fireEvent.change(screen.getByLabelText(/name/i), { target: { value: 'Mitchel' } });
    fireEvent.click(screen.getByRole('button', { name: /post|sign/i }));

    expect(submit).toHaveBeenCalledWith('Mitchel');
  });

  it('offers a rematch on any ending', () => {
    sitDown();
    render(<ChessMatch />);
    setMatch({ stage: 'OVER', result: 'draw' });

    expect(screen.getByRole('button', { name: /again|rematch/i })).toBeInTheDocument();
  });

  it('abandons the match when the player walks away', () => {
    sitDown();
    render(<ChessMatch />);
    setMatch({ stage: 'PLAYING' });

    act(() => useExperience.getState().back());

    // Leaving must not leave a game running behind the player's back — walking
    // back over would otherwise drop them into a half-finished position.
    expect(useMatch.getState().stage).toBe('SETUP');
  });

  it('surfaces an engine error rather than looking hung', () => {
    sitDown();
    render(<ChessMatch />);
    setMatch({ stage: 'PLAYING', error: 'The engine stopped responding.' });

    expect(screen.getByTestId('chess-match')).toHaveTextContent(/stopped responding/i);
  });
});
