import { beforeEach, describe, expect, it } from 'vitest';
import { postScore, topScores } from './scores';
import { minStridesFor, TRACK_LENGTH } from './dash';
import { letterProblem } from '@/state/mailStore';

// With no database configured (as in tests), scores stay in this browser, so
// the whole round trip can be checked here.

describe('scores', () => {
  beforeEach(() => window.localStorage.clear());

  it('refuses a name the filter refuses, before sending anything', async () => {
    expect(await postScore('dash-100m', '   ', 12, { strides: 99 })).toEqual({ ok: false, reason: 'name' });
  });

  it('refuses an impossible score or missing evidence', async () => {
    expect(await postScore('dash-100m', 'Mitchel', 1, { strides: 99 })).toEqual({ ok: false, reason: 'score' });
    expect(await postScore('dash-100m', 'Mitchel', 12, { strides: 2 })).toEqual({ ok: false, reason: 'score' });
  });

  it('posts a fair run and ranks it', async () => {
    const strides = minStridesFor(TRACK_LENGTH) + 20;
    expect(await postScore('dash-100m', 'Slow', 14, { strides })).toEqual({ ok: true });
    expect(await postScore('dash-100m', 'Fast', 10.5, { strides })).toEqual({ ok: true });
    expect((await topScores('dash-100m')).map((e) => e.name)).toEqual(['Fast', 'Slow']);
  });
});

describe('letters', () => {
  const letter = { message: 'hello', from: 'Sam', trap: '' };
  it('needs a message and who it is from, and not too much', () => {
    expect(letterProblem(letter)).toBeNull();
    expect(letterProblem({ ...letter, message: '   ' })).toBe('empty');
    expect(letterProblem({ ...letter, from: '  ' })).toBe('unsigned');
    expect(letterProblem({ ...letter, from: 'x'.repeat(61) })).toBe('long');
    expect(letterProblem({ ...letter, message: 'x'.repeat(2001) })).toBe('long');
  });
});
