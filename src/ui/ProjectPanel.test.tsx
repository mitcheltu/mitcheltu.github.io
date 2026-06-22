import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ProjectPanel } from './ProjectPanel';
import { useExperience } from '@/state/experienceStore';
import { projects } from '@/data/projects';

describe('ProjectPanel', () => {
  beforeEach(() => useExperience.getState().reset());

  it('renders nothing when not focused on a project', () => {
    const { container } = render(<ProjectPanel />);
    expect(container).toBeEmptyDOMElement();
  });
  it('shows the focused project details', () => {
    useExperience.getState().enter();
    useExperience.getState().focusProject(projects[0].id);
    render(<ProjectPanel />);
    expect(screen.getByText(projects[0].title)).toBeInTheDocument();
    expect(screen.getByText(projects[0].description)).toBeInTheDocument();
  });
});
