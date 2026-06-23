import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { useExperience } from '@/state/experienceStore';

const sample = [{ id: 'g1', result: 'checkmate', plyCount: 7, finishedAt: '2026-06-22T00:00:00Z', moves: [] }];

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async () => ({ json: async () => ({ games: sample }) })) as unknown as typeof fetch);
});

import { ChessArchive } from './ChessArchive';

describe('ChessArchive', () => {
  beforeEach(() => {
    useExperience.getState().reset();
    useExperience.getState().enter();
    useExperience.getState().focusChess();
    useExperience.getState().viewArchive();
  });

  it('lists finished games in CHESS_ARCHIVE', async () => {
    render(<ChessArchive />);
    expect(await screen.findByText(/checkmate/i)).toBeInTheDocument();
  });
});
