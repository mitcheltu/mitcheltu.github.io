import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ComputerDesk } from './ComputerDesk';
vi.mock('next/dynamic', () => ({ default: () => function MockWorld({ active }: { active: boolean }) { return <div data-testid="embedded-world" data-active={active} />; } }));
describe('retro computer', () => {
  it('starts off, powers on in a dialog without navigation, and restores focus when closed', () => {
    render(<main><ComputerDesk /></main>);
    const power = screen.getByRole('button', { name: 'Turn on the computer' });
    expect(screen.queryByTestId('embedded-world')).toBeNull();
    expect(screen.queryByRole('button', { name: 'W' })).toBeNull();
    fireEvent.click(power);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByTestId('embedded-world')).toHaveAttribute('data-active', 'true');
    expect(document.body.style.overflow).toBe('hidden');
    fireEvent.click(screen.getByRole('button', { name: 'Turn off computer and return to portfolio' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByTestId('embedded-world')).toBeNull();
    expect(document.body.style.overflow).toBe('');
    expect(power).toHaveFocus();
  });
  it('can dismiss the monitor with Escape', () => {
    render(<ComputerDesk />);
    fireEvent.click(screen.getByRole('button', { name: 'Turn on the computer' }));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
