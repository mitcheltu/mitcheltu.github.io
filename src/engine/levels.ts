// Difficulty. Pure.
//
// Strength comes entirely from how long the search runs, never from a different
// network. That is what makes "engine strength" an honest single number for the
// leaderboard: every level is the same brain, thinking for longer.
//
// Temperature falls as strength rises. A weak level that always played its
// argmax would replay one identical game forever; sampling from the visit
// counts gives it variety, and costs nothing at the top level where temperature
// is zero and the engine simply plays its best move.
//
// See docs/specs/2026-08-20-chess-policy-value-engine-design.md §7.

export const LEVEL_IDS = ['casual', 'club', 'master'] as const;
export type LevelId = (typeof LEVEL_IDS)[number];

export interface Level {
  id: LevelId;
  label: string;
  /** MCTS simulations per move. */
  sims: number;
  /** 0 = always the most-visited move; 1 = sample proportional to visits. */
  temperature: number;
  /** Leaderboard score for beating this level. */
  score: number;
  /** One line for the chooser. */
  blurb: string;
  /** How it differs from the others, in the engine's own terms. */
  detail: string;
}

export const LEVELS: Record<LevelId, Level> = {
  casual: {
    id: 'casual',
    label: 'Casual',
    sims: 64,
    temperature: 1,
    score: 1,
    blurb: 'Barely looks ahead. Plays on instinct.',
    detail: '64 MCTS simulations a move, then picks loosely in proportion to them (temperature 1)',
  },
  club: {
    id: 'club',
    label: 'Club',
    sims: 256,
    temperature: 0.3,
    score: 2,
    blurb: 'Sees your threats. Punishes loose pieces.',
    detail: '256 simulations, and nearly always the move it searched most (temperature 0.3)',
  },
  master: {
    id: 'master',
    label: 'Master',
    sims: 800,
    temperature: 0,
    score: 3,
    blurb: 'Thinks hard, plays its best move every time.',
    detail: '800 simulations, and always the move it searched most (temperature 0)',
  },
};

export function isLevelId(value: unknown): value is LevelId {
  return typeof value === 'string' && (LEVEL_IDS as readonly string[]).includes(value);
}

export function levelForScore(score: number): Level | null {
  return LEVEL_IDS.map((id) => LEVELS[id]).find((l) => l.score === score) ?? null;
}

/**
 * Choose a move from the search's visit counts.
 *
 * At temperature 0 this is argmax. Above 0 the counts are raised to `1/t` and
 * sampled, so a higher temperature flattens the distribution and lets weaker
 * moves through.
 */
export function pickMove(
  moves: readonly string[],
  visits: readonly number[],
  temperature: number,
  random: () => number = Math.random,
): string {
  if (moves.length === 0) return '';
  if (moves.length === 1) return moves[0];

  if (temperature <= 0) {
    let best = 0;
    for (let i = 1; i < visits.length; i++) if (visits[i] > visits[best]) best = i;
    return moves[best];
  }

  const weights = visits.map((n) => Math.pow(Math.max(0, n), 1 / temperature));
  const total = weights.reduce((a, b) => a + b, 0);
  // Nothing visited (an aborted search, or a single forced reply): every move
  // is equally justified, so pick uniformly rather than always the first.
  if (total <= 0) return moves[Math.floor(random() * moves.length)] ?? moves[0];

  let r = random() * total;
  for (let i = 0; i < moves.length; i++) {
    r -= weights[i];
    if (r < 0) return moves[i];
  }
  return moves[moves.length - 1];
}
