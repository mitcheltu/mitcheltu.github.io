import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { ChessDarkness } from './ChessDarkness';
import { useExperience } from '@/state/experienceStore';

describe('ChessDarkness', () => {
  beforeEach(() => {
    act(() => useExperience.getState().reset());
  });

  it('is absent while walking around', () => {
    render(<ChessDarkness />);
    expect(screen.queryByTestId('chess-darkness')).toBeNull();
  });

  it('is absent at the pond and the track, which are not the board', () => {
    act(() => {
      useExperience.getState().enter();
      useExperience.getState().focus('pond');
    });
    render(<ChessDarkness />);
    expect(screen.queryByTestId('chess-darkness')).toBeNull();
  });

  it('covers the world once the player is at the board', () => {
    act(() => {
      useExperience.getState().enter();
      useExperience.getState().focus('chess');
    });
    render(<ChessDarkness />);

    const overlay = screen.getByTestId('chess-darkness');
    expect(overlay).toBeInTheDocument();
    // It must never eat the drag that plays a move — the board is underneath it.
    expect(overlay).toHaveClass('pointer-events-none');
  });
});
