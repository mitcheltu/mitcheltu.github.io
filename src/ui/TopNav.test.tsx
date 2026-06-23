import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { TopNav } from './TopNav';
import { useExperience } from '@/state/experienceStore';
import { projects } from '@/data/projects';
import { about } from '@/data/site';

describe('TopNav', () => {
  beforeEach(() => useExperience.getState().reset());

  it('opens the Projects dropdown and focuses a project', () => {
    render(<TopNav />);
    fireEvent.click(screen.getByText(/projects/i));
    fireEvent.click(screen.getByText(projects[0].title));
    expect(useExperience.getState().phase).toBe('PROJECT_FOCUS');
    expect(useExperience.getState().selectedProjectId).toBe(projects[0].id);
  });

  it('opens the About modal', () => {
    render(<TopNav />);
    fireEvent.click(screen.getByText('About'));
    expect(screen.getByText(about.name)).toBeInTheDocument();
  });

  it('Play Chess focuses the chess station', () => {
    render(<TopNav />);
    fireEvent.click(screen.getByText(/play chess/i));
    expect(useExperience.getState().phase).toBe('CHESS_FOCUS');
  });
});
