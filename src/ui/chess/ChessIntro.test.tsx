import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ChessIntro } from './ChessIntro';
import { useExperience } from '@/state/experienceStore';
import { useMatch } from '@/state/matchStore';

// The engine worker cannot start under jsdom, and none of these tests are about
// what it would say. A search that never resolves is the honest stand-in.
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

describe('ChessIntro', () => {
  beforeEach(() => {
    act(() => {
      useExperience.getState().reset();
      useMatch.getState().abandon();
    });
  });

  it('stays out of the way until the player sits down at the board', () => {
    render(<ChessIntro />);
    expect(screen.queryByRole('button', { name: /casual/i })).toBeNull();
  });

  it('offers both colours and every difficulty', () => {
    sitDown();
    render(<ChessIntro />);

    expect(screen.getByRole('radio', { name: /white/i })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /black/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /casual/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /club/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /master/i })).toBeInTheDocument();
  });

  it('begins a match with the chosen colour and level', () => {
    sitDown();
    render(<ChessIntro />);

    fireEvent.click(screen.getByRole('radio', { name: /black/i }));
    fireEvent.click(screen.getByRole('button', { name: /master/i }));

    const match = useMatch.getState();
    expect(match.stage).toBe('PLAYING');
    expect(match.playerColor).toBe('b');
    expect(match.level).toBe('master');
  });

  it('defaults to White, so the level button alone is enough to start', () => {
    sitDown();
    render(<ChessIntro />);

    fireEvent.click(screen.getByRole('button', { name: /casual/i }));

    expect(useMatch.getState().playerColor).toBe('w');
    expect(useMatch.getState().level).toBe('casual');
  });

  it('disappears once the match is under way', () => {
    sitDown();
    render(<ChessIntro />);

    fireEvent.click(screen.getByRole('button', { name: /club/i }));

    expect(screen.queryByRole('button', { name: /club/i })).toBeNull();
  });
});
