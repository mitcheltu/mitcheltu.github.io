// Leaderboard rules. Pure — no storage, no fetch, no React.
//
// There are two scoreboards already and more events are planned, so ranking,
// validation and board metadata live here rather than being reimplemented per
// event. Adding a board means adding one entry to BOARDS.

import { FISH_MIN, FISH_MAX } from '@/scene/fishing';
import { minStridesFor, TRACK_LENGTH as DASH_DISTANCE } from './dash';
import { LEVELS, LEVEL_IDS } from '@/engine/levels';
import { verifyWin } from './verifyGame';

export const TOP_N = 20;

export const BOARD_IDS = ['dash-100m', 'biggest-catch', 'beat-the-engine'] as const;
export type BoardId = (typeof BOARD_IDS)[number];

export interface ScoreEntry {
  name: string;
  score: number;
  /** ISO timestamp. Also the tie-break: whoever got there first ranks higher. */
  createdAt: string;
}

export interface BoardSpec {
  id: BoardId;
  label: string;
  unit: string;
  /** 'asc' — lower scores rank higher (times). 'desc' — higher wins (sizes). */
  order: 'asc' | 'desc';
  /** Inclusive plausibility bounds. Anything outside is rejected server-side. */
  min: number;
  max: number;
  /** Decimal places to display. */
  precision: number;
  /**
   * Display names for scores that are really categories, not quantities.
   *
   * The chess board ranks by which engine strength you beat, so a bare "3"
   * means nothing to a reader while "Master" means everything. Boards that
   * measure genuine quantities leave this unset.
   */
  labels?: Record<number, string>;
}

export const BOARDS: Record<BoardId, BoardSpec> = {
  'dash-100m': {
    id: 'dash-100m',
    label: '100m dash',
    unit: 's',
    order: 'asc',
    // The floor is well under any achievable time. It exists to reject a forged
    // 0.01s, not to police skill — see the honesty note in the design spec.
    min: 6,
    max: 120,
    precision: 2,
  },
  'biggest-catch': {
    id: 'biggest-catch',
    label: 'Biggest catch',
    unit: '"',
    order: 'desc',
    min: FISH_MIN,
    max: FISH_MAX,
    precision: 1,
  },
  'beat-the-engine': {
    id: 'beat-the-engine',
    label: 'Beat the engine',
    unit: '',
    // Higher difficulty ranks higher; ties go to whoever did it first.
    order: 'desc',
    min: 1,
    max: LEVEL_IDS.length,
    precision: 0,
    labels: Object.fromEntries(
      LEVEL_IDS.map((id) => [LEVELS[id].score, LEVELS[id].label]),
    ),
  },
};

export function isBoardId(value: unknown): value is BoardId {
  return typeof value === 'string' && (BOARD_IDS as readonly string[]).includes(value);
}

/** Is this score physically possible for this board? */
export function isPlausibleScore(spec: BoardSpec, score: unknown): score is number {
  return (
    typeof score === 'number' &&
    Number.isFinite(score) &&
    score >= spec.min &&
    score <= spec.max
  );
}

/** Rank entries best-first, breaking ties by who submitted first. */
export function rank(
  entries: readonly ScoreEntry[],
  spec: BoardSpec,
): ScoreEntry[] {
  const dir = spec.order === 'asc' ? 1 : -1;
  return [...entries].sort((a, b) => {
    if (a.score !== b.score) return (a.score - b.score) * dir;
    return a.createdAt.localeCompare(b.createdAt);
  });
}

/** Add an entry and return the trimmed, ranked board. */
export function insertScore(
  entries: readonly ScoreEntry[],
  entry: ScoreEntry,
  spec: BoardSpec,
  topN = TOP_N,
): ScoreEntry[] {
  return rank([...entries, entry], spec).slice(0, topN);
}

/**
 * Board-specific checks on the extra evidence a client sends with a score.
 *
 * The dash reports how many keypresses produced the run. A submission claiming
 * a hundred metres from six presses did not happen, whatever its time says.
 *
 * This is deterrence, not security — someone can post a plausible stride count
 * as easily as a plausible time. It raises the cost of a lazy forgery, and the
 * real backstop remains that the owner can purge the board.
 */
export function validateMeta(
  board: BoardId,
  meta: unknown,
): { ok: true } | { ok: false; reason: string } {
  // Chess is the one board whose evidence can be *checked* rather than merely
  // sanity-tested: the submitted game is replayed from the start position and
  // has to end in checkmate with the engine's side mated. See verifyGame.ts.
  if (board === 'beat-the-engine') return verifyWin(meta);

  if (board !== 'dash-100m') return { ok: true };

  const strides = (meta as { strides?: unknown } | null)?.strides;
  if (typeof strides !== 'number' || !Number.isFinite(strides)) {
    return { ok: false, reason: 'That run is missing its stride count.' };
  }
  if (strides < minStridesFor(DASH_DISTANCE)) {
    return { ok: false, reason: 'That run is not possible.' };
  }
  return { ok: true };
}

export function formatScore(score: number, spec: BoardSpec): string {
  const label = spec.labels?.[score];
  if (label) return label;
  return `${score.toFixed(spec.precision)}${spec.unit}`;
}
