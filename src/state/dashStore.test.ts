import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MARKS_MS, SET_MAX_MS, SET_MIN_MS, setPause, useDash } from './dashStore';

describe('the starter', () => {
  beforeEach(() => { vi.useFakeTimers(); useDash.getState().reset(); });
  afterEach(() => { useDash.getState().reset(); vi.useRealTimers(); });

  it('calls marks, then set, then fires the gun and starts the clock', () => {
    const shots = useDash.getState().shots;
    useDash.getState().start();
    expect(useDash.getState().call).toBe('marks');
    expect(useDash.getState().run.status).toBe('idle');
    vi.advanceTimersByTime(MARKS_MS);
    expect(useDash.getState().call).toBe('set');
    vi.advanceTimersByTime(SET_MAX_MS);
    expect(useDash.getState().call).toBe('go');
    expect(useDash.getState().shots).toBe(shots + 1);
    expect(useDash.getState().run.status).toBe('running');
  });

  it('waits a different, bounded time before the gun', () => {
    expect(setPause(0)).toBe(SET_MIN_MS);
    expect(setPause(1)).toBe(SET_MAX_MS);
    expect(setPause(0.5)).toBeGreaterThan(SET_MIN_MS);
  });

  it('calls a false start on a press during set, then starts again', () => {
    useDash.getState().start();
    vi.advanceTimersByTime(MARKS_MS);
    useDash.getState().press('left');
    expect(useDash.getState().call).toBe('false');
    expect(useDash.getState().run.status).toBe('idle');
    vi.advanceTimersByTime(2000);
    expect(useDash.getState().call).toBe('marks');
  });

  it('ignores presses on your marks', () => {
    useDash.getState().start();
    useDash.getState().press('left');
    expect(useDash.getState().call).toBe('marks');
  });
});
