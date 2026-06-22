import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ProjectNav } from './ProjectNav';
import { useExperience } from '@/state/experienceStore';
import { projects } from '@/data/projects';

describe('ProjectNav', () => {
  beforeEach(() => { useExperience.getState().reset(); useExperience.getState().enter(); });

  it('lists all projects in OVERVIEW', () => {
    render(<ProjectNav />);
    for (const p of projects) expect(screen.getByText(p.title)).toBeInTheDocument();
  });
  it('clicking a project focuses it', () => {
    render(<ProjectNav />);
    fireEvent.click(screen.getByText(projects[0].title));
    expect(useExperience.getState().phase).toBe('PROJECT_FOCUS');
    expect(useExperience.getState().selectedProjectId).toBe(projects[0].id);
  });
});
