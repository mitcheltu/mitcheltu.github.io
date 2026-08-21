import { describe, it, expect } from 'vitest';
import { LEVELS, LEVEL_IDS, isLevelId, levelForScore, pickMove } from './levels';

describe('levels', () => {
  it('gets harder and slower in order', () => {
    const sims = LEVEL_IDS.map((id) => LEVELS[id].sims);
    const scores = LEVEL_IDS.map((id) => LEVELS[id].score);
    expect(sims).toEqual([...sims].sort((a, b) => a - b));
    expect(scores).toEqual([1, 2, 3]);
  });

  it('lowers temperature as strength rises, so the top level always plays its best', () => {
    const temps = LEVEL_IDS.map((id) => LEVELS[id].temperature);
    expect(temps).toEqual([...temps].sort((a, b) => b - a));
    expect(LEVELS.master.temperature).toBe(0);
  });

  it('maps scores back to levels', () => {
    expect(levelForScore(3)?.id).toBe('master');
    expect(levelForScore(1)?.id).toBe('casual');
    expect(levelForScore(9)).toBeNull();
  });

  it('recognises its own ids and nothing else', () => {
    expect(isLevelId('club')).toBe(true);
    expect(isLevelId('grandmaster')).toBe(false);
    expect(isLevelId(3)).toBe(false);
  });
});

describe('pickMove', () => {
  const moves = ['a', 'b', 'c'];

  it('takes the most visited move at temperature 0', () => {
    expect(pickMove(moves, [3, 40, 7], 0)).toBe('b');
  });

  it('is deterministic at temperature 0 regardless of the random source', () => {
    expect(pickMove(moves, [3, 40, 7], 0, () => 0.99)).toBe('b');
    expect(pickMove(moves, [3, 40, 7], 0, () => 0)).toBe('b');
  });

  it('samples proportionally to visits at temperature 1', () => {
    // Cumulative over [10, 30, 60] normalised: a<0.1, b<0.4, c otherwise.
    expect(pickMove(moves, [10, 30, 60], 1, () => 0.05)).toBe('a');
    expect(pickMove(moves, [10, 30, 60], 1, () => 0.3)).toBe('b');
    expect(pickMove(moves, [10, 30, 60], 1, () => 0.9)).toBe('c');
  });

  it('can pick a weaker move at high temperature, which is the point', () => {
    const picks = new Set<string>();
    let seed = 0;
    for (let i = 0; i < 200; i++) {
      seed = (seed * 9301 + 49297) % 233280;
      picks.add(pickMove(moves, [10, 30, 60], 1, () => seed / 233280));
    }
    expect(picks.size).toBeGreaterThan(1);
  });

  it('handles a single move', () => {
    expect(pickMove(['only'], [0], 1)).toBe('only');
  });

  it('returns empty for no moves', () => {
    expect(pickMove([], [], 1)).toBe('');
  });

  it('falls back to uniform when nothing was visited', () => {
    expect(moves).toContain(pickMove(moves, [0, 0, 0], 1, () => 0.5));
  });
});
