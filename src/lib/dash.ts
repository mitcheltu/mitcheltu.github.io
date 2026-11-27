// The 100m dash. Pure — no React, no three.js, no ambient clock; every function
// takes the current time as an argument so the whole event can be simulated in
// a test.
//
// The mechanic is the arcade track-and-field one: alternate left and right in
// rhythm. Two deliberate choices:
//
//   * Alternating, not mashing. Hammering one key does nothing — you stumble.
//   * Speed comes from cadence *consistency*, not raw press count. A ragged
//     rhythm converts into less speed than a steady one at the same rate, so
//     the skill being tested is timing rather than finger speed. It also makes
//     the event marginally less trivial to script, though see the honesty note
//     about anti-cheat in the design spec.

export const TRACK_LENGTH = 100;

/** Top speed, m/s. Caps the event at roughly 8.5s for a perfect run. */
export const MAX_SPEED = 12;

/** Cadence that yields BASE_SPEED. Pressing faster than this goes faster still,
 *  up to MAX_SPEED. */
const TARGET_INTERVAL_MS = 130;
const BASE_SPEED = 9;

/** Fraction of speed kept after pressing the wrong key. */
const STUMBLE_FACTOR = 0.55;

/** How much a press pulls current speed toward its impulse. */
const IMPULSE_BLEND = 0.55;

/** Speed lost per second when not pressing anything. */
const DECAY_PER_SECOND = 1.7;

/** Beyond this relative change in cadence, the rhythm counts as ragged. */
const RAGGED_THRESHOLD = 0.35;
const RAGGED_PENALTY = 0.72;

/** Longest stride a runner could plausibly take, used to sanity-check a
 *  submitted run against its keypress count. */
export const MAX_STRIDE_METRES = 2.6;

export type Side = 'left' | 'right';

export interface DashState {
  status: 'idle' | 'running' | 'finished';
  /** Metres covered. */
  distance: number;
  /** Current speed, m/s. */
  speed: number;
  lastKey: Side | null;
  lastPressAt: number;
  lastInterval: number | null;
  startedAt: number;
  updatedAt: number;
  /** Finish time in seconds; 0 until finished. */
  elapsed: number;
  strides: number;
  stumbles: number;
}

export function idleDash(): DashState {
  return {
    status: 'idle',
    distance: 0,
    speed: 0,
    lastKey: null,
    lastPressAt: 0,
    lastInterval: null,
    startedAt: 0,
    updatedAt: 0,
    elapsed: 0,
    strides: 0,
    stumbles: 0,
  };
}

export function startDash(now: number): DashState {
  return { ...idleDash(), status: 'running', startedAt: now, updatedAt: now };
}

function speedFromInterval(intervalMs: number): number {
  if (intervalMs <= 0) return MAX_SPEED;
  return Math.min(MAX_SPEED, BASE_SPEED * (TARGET_INTERVAL_MS / intervalMs));
}

/** Register a keypress. */
export function press(state: DashState, side: Side, now: number): DashState {
  if (state.status !== 'running') return state;

  // Same key twice: you have tripped over your own feet.
  if (state.lastKey === side) {
    return {
      ...state,
      speed: state.speed * STUMBLE_FACTOR,
      stumbles: state.stumbles + 1,
      lastKey: side,
      lastPressAt: now,
      lastInterval: null,
    };
  }

  // First press of the run establishes the foot but has no cadence yet.
  if (state.lastKey === null) {
    return { ...state, lastKey: side, lastPressAt: now, strides: state.strides + 1 };
  }

  const interval = now - state.lastPressAt;
  let impulse = speedFromInterval(interval);

  if (state.lastInterval !== null && state.lastInterval > 0) {
    const change = Math.abs(interval - state.lastInterval) / state.lastInterval;
    if (change > RAGGED_THRESHOLD) impulse *= RAGGED_PENALTY;
  }

  return {
    ...state,
    speed: state.speed + (impulse - state.speed) * IMPULSE_BLEND,
    lastKey: side,
    lastPressAt: now,
    lastInterval: interval,
    strides: state.strides + 1,
  };
}

/** Advance the run to `now`: decay speed, cover ground, detect the finish. */
export function tick(state: DashState, now: number): DashState {
  if (state.status !== 'running') return state;

  // Guard against a backgrounded tab returning an enormous delta.
  const dt = Math.min(Math.max(now - state.updatedAt, 0) / 1000, 0.1);
  if (dt === 0) return state;

  const speed = state.speed * Math.exp(-DECAY_PER_SECOND * dt);
  const distance = state.distance + speed * dt;

  if (distance >= TRACK_LENGTH) {
    return {
      ...state,
      status: 'finished',
      distance: TRACK_LENGTH,
      speed,
      updatedAt: now,
      elapsed: (now - state.startedAt) / 1000,
    };
  }

  return { ...state, speed, distance, updatedAt: now };
}

/** 0…1 along the course. */
export function progress(state: DashState): number {
  return Math.min(1, state.distance / TRACK_LENGTH);
}

/** Fewest keypresses that could plausibly have carried a runner this far.
 *  Used server-side to reject a submission whose stride count does not match
 *  the ground supposedly covered. */
export function minStridesFor(distance: number): number {
  return Math.ceil(distance / MAX_STRIDE_METRES);
}
