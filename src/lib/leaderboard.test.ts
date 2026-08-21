import { describe, it, expect } from 'vitest';
import {
  BOARDS,
  BOARD_IDS,
  isBoardId,
  isPlausibleScore,
  rank,
  insertScore,
  formatScore,
  validateMeta,
  type ScoreEntry,
} from './leaderboard';

const dash = BOARDS['dash-100m'];
const catchBoard = BOARDS['biggest-catch'];

const entry = (name: string, score: number, createdAt: string): ScoreEntry => ({
  name,
  score,
  createdAt,
});

describe('board metadata', () => {
  it('exposes a spec for every declared board id', () => {
    for (const id of BOARD_IDS) expect(BOARDS[id].id).toBe(id);
  });

  it('recognises only known board ids', () => {
    expect(isBoardId('dash-100m')).toBe(true);
    expect(isBoardId('biggest-catch')).toBe(true);
    expect(isBoardId('../../etc/passwd')).toBe(false);
    expect(isBoardId(7)).toBe(false);
  });
});

describe('isPlausibleScore', () => {
  it('accepts scores inside the bounds', () => {
    expect(isPlausibleScore(dash, 11.4)).toBe(true);
    expect(isPlausibleScore(catchBoard, 30)).toBe(true);
  });

  it('accepts the bounds themselves', () => {
    expect(isPlausibleScore(dash, dash.min)).toBe(true);
    expect(isPlausibleScore(dash, dash.max)).toBe(true);
  });

  it('rejects a forged impossible time', () => {
    expect(isPlausibleScore(dash, 0.01)).toBe(false);
    expect(isPlausibleScore(dash, -5)).toBe(false);
  });

  it('rejects a fish larger than the pond can produce', () => {
    expect(isPlausibleScore(catchBoard, 9999)).toBe(false);
  });

  it('rejects non-finite and non-numeric values', () => {
    expect(isPlausibleScore(dash, NaN)).toBe(false);
    expect(isPlausibleScore(dash, Infinity)).toBe(false);
    expect(isPlausibleScore(dash, '10' as unknown)).toBe(false);
    expect(isPlausibleScore(dash, null)).toBe(false);
  });
});

describe('rank', () => {
  it('puts the fastest time first on an ascending board', () => {
    const out = rank(
      [entry('a', 12, '2026-01-01'), entry('b', 10, '2026-01-01'), entry('c', 11, '2026-01-01')],
      dash,
    );
    expect(out.map((e) => e.name)).toEqual(['b', 'c', 'a']);
  });

  it('puts the biggest fish first on a descending board', () => {
    const out = rank(
      [entry('a', 12, '2026-01-01'), entry('b', 30, '2026-01-01'), entry('c', 20, '2026-01-01')],
      catchBoard,
    );
    expect(out.map((e) => e.name)).toEqual(['b', 'c', 'a']);
  });

  it('breaks ties in favour of whoever got there first', () => {
    const out = rank(
      [entry('later', 10, '2026-05-01T00:00:00Z'), entry('earlier', 10, '2026-01-01T00:00:00Z')],
      dash,
    );
    expect(out.map((e) => e.name)).toEqual(['earlier', 'later']);
  });

  it('does not mutate its input', () => {
    const input = [entry('a', 12, '2026-01-01'), entry('b', 10, '2026-01-01')];
    const copy = [...input];
    rank(input, dash);
    expect(input).toEqual(copy);
  });
});

describe('insertScore', () => {
  it('places a new best at the top', () => {
    const board = [entry('a', 11, '2026-01-01')];
    const out = insertScore(board, entry('new', 9.9, '2026-02-01'), dash);
    expect(out[0].name).toBe('new');
  });

  it('trims the board to the top N', () => {
    const board = Array.from({ length: 5 }, (_, i) =>
      entry(`p${i}`, 10 + i, '2026-01-01'),
    );
    const out = insertScore(board, entry('slow', 99, '2026-02-01'), dash, 5);
    expect(out).toHaveLength(5);
    expect(out.some((e) => e.name === 'slow')).toBe(false);
  });

  it('keeps a qualifying entry and drops the worst', () => {
    const board = Array.from({ length: 5 }, (_, i) =>
      entry(`p${i}`, 10 + i, '2026-01-01'),
    );
    const out = insertScore(board, entry('good', 10.5, '2026-02-01'), dash, 5);
    expect(out.some((e) => e.name === 'good')).toBe(true);
    expect(out.some((e) => e.name === 'p4')).toBe(false);
  });
});

describe('formatScore', () => {
  it('formats with each board’s unit and precision', () => {
    expect(formatScore(11.234, dash)).toBe('11.23s');
    expect(formatScore(30.05, catchBoard)).toBe('30.1"');
  });
});

describe('beat-the-engine board', () => {
  const chess = BOARDS['beat-the-engine'];

  it('is registered', () => {
    expect(isBoardId('beat-the-engine')).toBe(true);
    expect(BOARD_IDS).toContain('beat-the-engine');
  });

  it('ranks a harder win above an easier one', () => {
    const entries: ScoreEntry[] = [
      { name: 'casual', score: 1, createdAt: '2026-01-01T00:00:00Z' },
      { name: 'master', score: 3, createdAt: '2026-01-02T00:00:00Z' },
      { name: 'club', score: 2, createdAt: '2026-01-03T00:00:00Z' },
    ];
    expect(rank(entries, chess).map((e) => e.name)).toEqual([
      'master',
      'club',
      'casual',
    ]);
  });

  it('names the level instead of printing a bare number', () => {
    expect(formatScore(1, chess)).toBe('Casual');
    expect(formatScore(2, chess)).toBe('Club');
    expect(formatScore(3, chess)).toBe('Master');
  });

  it('falls back to the numeric format for a score with no label', () => {
    expect(formatScore(7, chess)).toBe('7');
  });

  it('rejects an impossible difficulty', () => {
    expect(isPlausibleScore(chess, 0)).toBe(false);
    expect(isPlausibleScore(chess, 4)).toBe(false);
    expect(isPlausibleScore(chess, 3)).toBe(true);
  });

  it('routes its meta through the replay verifier', () => {
    const won = validateMeta('beat-the-engine', {
      moves: ['f2f3', 'e7e5', 'g2g4', 'd8h4'],
      engineColor: 'w',
    });
    expect(won).toEqual({ ok: true });

    const unfinished = validateMeta('beat-the-engine', {
      moves: ['e2e4'],
      engineColor: 'b',
    });
    expect(unfinished.ok).toBe(false);
  });

  it('leaves the other boards' + '’' + ' meta rules alone', () => {
    expect(validateMeta('biggest-catch', null)).toEqual({ ok: true });
  });
});
