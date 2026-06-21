import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { OpeningSelector } from './OpeningSelector';
import { useExperience } from '@/state/experienceStore';
import { openings } from '@/data/openings';

describe('OpeningSelector', () => {
  beforeEach(() => useExperience.getState().reset());

  it('lists all openings in IDLE', () => {
    render(<OpeningSelector />);
    for (const o of openings) expect(screen.getByText(o.name)).toBeInTheDocument();
  });
  it('selecting an opening updates the store', () => {
    render(<OpeningSelector />);
    fireEvent.click(screen.getByText(openings[0].name));
    expect(useExperience.getState().selectedOpeningId).toBe(openings[0].id);
    expect(useExperience.getState().phase).toBe('OPENING_SELECTED');
  });
});
