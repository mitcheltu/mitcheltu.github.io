import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { careerStops, projectStops } from '@/data/showcase';

vi.mock('next/font/google', () => ({
  Silkscreen: () => ({ variable: 'font-pixel', style: { fontFamily: 'Silkscreen' } }),
  Space_Mono: () => ({ variable: 'font-mono', style: { fontFamily: 'Space Mono' } }),
  IBM_Plex_Sans: () => ({ variable: 'font-sans', style: { fontFamily: 'IBM Plex Sans' } }),
}));
const push = vi.fn(), prefetch = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, prefetch }) }));
// three.js needs WebGL; the viewer is covered by its own scene test.
vi.mock('./graphics/CarViewer', () => ({ default: () => <div data-testid="car-viewer" /> }));

const { default: Home } = await import('@/app/page');

describe('landing page', () => {
  beforeEach(() => window.history.replaceState(null, '', '/'));

  it('names the site owner at heading level 1', () => {
    render(<Home />);
    expect(screen.getByRole('heading', { level: 1, name: 'Mitchel Tu' })).toBeInTheDocument();
  });

  it('keeps the text to a few real links, with the current LinkedIn', () => {
    render(<Home />);
    for (const name of ['GitHub', 'LinkedIn', 'Résumé', 'Email']) expect(screen.getByRole('link', { name })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'LinkedIn' })).toHaveAttribute('href', 'https://www.linkedin.com/in/mitcheltu/');
  });

  it('links to the world, which the portal can also open', () => {
    render(<Home />);
    expect(screen.getByRole('link', { name: 'World' })).toHaveAttribute('href', '/world');
  });

  it('falls back to plain text when WebGL is unavailable', () => {
    const { container } = render(<Home />);
    expect(container.querySelector('.ph-root')).toHaveAttribute('data-gl', 'off');
  });

  it('switches the fan on and off with a click, with no instructions on screen', () => {
    const { container } = render(<Home />);
    const fan = screen.getByRole('button', { name: /fan off/i });
    expect(fan).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(fan);
    expect(screen.getByRole('button', { name: /fan on/i })).toHaveAttribute('aria-pressed', 'true');
    expect(container.querySelector('.ph-fan')?.textContent).toBe('');
  });

  it('can be turned from the keyboard', () => {
    render(<Home />);
    const arrow = screen.getByRole('button', { name: /turn the fan/i });
    const before = arrow.style.transform;
    fireEvent.keyDown(arrow, { key: 'ArrowRight' });
    expect(arrow.style.transform).not.toBe(before);
  });

  it('opens on an overview of every project, with its keywords underneath', () => {
    render(<Home />);
    fireEvent.click(screen.getByRole('button', { name: 'Projects' }));
    const panel = screen.getByRole('region', { name: 'Projects' });
    const rows = within(panel).getAllByRole('button');
    expect(rows).toHaveLength(projectStops.length);
    projectStops.forEach((p, i) => {
      expect(rows[i]).toHaveTextContent(p.title);
      for (const s of p.stack) expect(within(rows[i]).getByText(s)).toBeInTheDocument();
    });
    // No descriptions and no arrows on the overview.
    expect(within(panel).queryByText(projectStops[0].summary)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Next project' })).not.toBeInTheDocument();
    expect(projectStops.map((p) => p.title)).toEqual(expect.arrayContaining(['Drowning-Detection Wearable', 'House Advantage']));
  });

  it('opens a project from the overview, loops round them with arrows, and goes back', async () => {
    render(<Home />);
    fireEvent.click(screen.getByRole('button', { name: 'Projects' }));
    fireEvent.click(screen.getByRole('button', { name: new RegExp(projectStops[0].title) }));
    const panel = screen.getByRole('region', { name: 'Project' });
    expect(within(panel).getByRole('heading', { name: projectStops[0].title })).toBeInTheDocument();
    expect(await screen.findByTestId('car-viewer')).toBeInTheDocument();
    expect(within(panel).getByRole('button', { name: /all projects/i })).toHaveFocus();
    // The projects loop: back from the first is the last.
    fireEvent.click(screen.getByRole('button', { name: 'Previous project' }));
    expect(within(panel).getByRole('heading', { name: projectStops[projectStops.length - 1].title })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next project' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next project' }));
    expect(within(panel).getByRole('heading', { name: projectStops[1].title })).toBeInTheDocument();
    expect(within(panel).getByRole('img', { name: /bladder/i })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(within(panel).getByRole('heading', { name: projectStops[2].title })).toBeInTheDocument();
    // Back to the overview, with focus on the project that was open; Escape from there goes home.
    fireEvent.click(within(panel).getByRole('button', { name: /all projects/i }));
    const list = screen.getByRole('region', { name: 'Projects' });
    expect(within(list).getByRole('button', { name: new RegExp(projectStops[2].title) })).toHaveFocus();
    fireEvent.click(within(list).getByRole('button', { name: new RegExp(projectStops[3].title) }));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByRole('region', { name: 'Projects' })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('region', { name: 'Projects' })).not.toBeInTheDocument();
  });

  it('gives every project page its stack and a short description', () => {
    render(<Home />);
    fireEvent.click(screen.getByRole('button', { name: 'Projects' }));
    fireEvent.click(screen.getByRole('button', { name: new RegExp(projectStops[0].title) }));
    for (let i = 0; i < projectStops.length; i++) {
      const panel = screen.getByRole('region', { name: 'Project' });
      const p = projectStops[i];
      expect(within(panel).getByText(p.summary)).toBeInTheDocument();
      expect(within(within(panel).getByRole('list', { name: 'Tech stack' })).getAllByRole('listitem')).toHaveLength(p.stack.length);
      fireEvent.click(screen.getByRole('button', { name: 'Next project' }));
    }
  });

  it('shows every role on one career page, by title and date in words, newest first', () => {
    render(<Home />);
    const buttons = screen.getAllByRole('button').map((b) => b.textContent);
    expect(buttons.indexOf('Career')).toBeLessThan(buttons.indexOf('Projects'));
    fireEvent.click(screen.getByRole('button', { name: 'Career' }));
    const panel = screen.getByRole('region', { name: 'Career' });
    const rows = within(panel).getAllByRole('button');
    expect(rows).toHaveLength(careerStops.length);
    const newest = careerStops[careerStops.length - 1];
    expect(rows[0]).toHaveTextContent(newest.role);
    expect(rows[0]).toHaveTextContent('September 2026 – Present');
    // Same-year spans name the year once; no summaries on the list.
    expect(within(panel).getByText('July – October 2026')).toBeInTheDocument();
    expect(within(panel).queryByText(newest.summary)).not.toBeInTheDocument();
  });

  it('opens a role into its full page and goes back with the back arrow or Escape', () => {
    render(<Home />);
    fireEvent.click(screen.getByRole('button', { name: 'Career' }));
    const panel = screen.getByRole('region', { name: 'Career' });
    const stats = careerStops.find((c) => c.id === 'stats')!;
    fireEvent.click(within(panel).getByRole('button', { name: new RegExp(stats.role) }));
    expect(within(panel).getByRole('heading', { name: stats.role })).toBeInTheDocument();
    expect(within(panel).getByText(stats.summary)).toBeInTheDocument();
    fireEvent.click(within(panel).getByRole('button', { name: /all experience/i }));
    expect(within(panel).getAllByRole('button')).toHaveLength(careerStops.length);
    expect(within(panel).getByRole('button', { name: new RegExp(stats.role) })).toHaveFocus();
    fireEvent.click(within(panel).getByRole('button', { name: new RegExp(stats.role) }));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(within(panel).queryByText(stats.summary)).not.toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('region', { name: 'Career' })).not.toBeInTheDocument();
  });

  it('gives every page its own address and follows the browser back button', () => {
    render(<Home />);
    fireEvent.click(screen.getByRole('button', { name: 'Projects' }));
    expect(window.location.hash).toBe('#projects');
    fireEvent.click(screen.getByRole('button', { name: new RegExp(projectStops[2].title) }));
    expect(window.location.hash).toBe(`#projects/${projectStops[2].id}`);
    act(() => {
      window.history.replaceState(null, '', '#projects');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    expect(screen.getByRole('region', { name: 'Projects' })).toBeInTheDocument();
  });

  it('opens straight onto a shared link', async () => {
    window.history.replaceState(null, '', '#career/stats');
    render(<Home />);
    const stats = careerStops.find((c) => c.id === 'stats')!;
    expect(await screen.findByRole('heading', { name: stats.role })).toBeInTheDocument();
  });

  it('puts the headline numbers above each project description', () => {
    render(<Home />);
    fireEvent.click(screen.getByRole('button', { name: 'Projects' }));
    fireEvent.click(screen.getByRole('button', { name: new RegExp(projectStops[0].title) }));
    const numbers = screen.getByRole('list', { name: 'Key numbers' });
    expect(within(numbers).getByText('75%')).toBeInTheDocument();
  });
});
