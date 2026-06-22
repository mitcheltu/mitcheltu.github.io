import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { IntroGate } from './IntroGate';
import { useExperience } from '@/state/experienceStore';

describe('IntroGate', () => {
  beforeEach(() => useExperience.getState().reset());

  it('shows the enter prompt during INTRO', () => {
    render(<IntroGate />);
    expect(screen.getByLabelText('Enter the board')).toBeInTheDocument();
  });
  it('clicking advances INTRO -> IDLE and hides itself', () => {
    const { rerender } = render(<IntroGate />);
    fireEvent.click(screen.getByLabelText('Enter the board'));
    expect(useExperience.getState().phase).toBe('IDLE');
    rerender(<IntroGate />);
    expect(screen.queryByLabelText('Enter the board')).not.toBeInTheDocument();
  });
});
