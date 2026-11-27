// Pure fishing mechanics — kept free of React/Three so it can be unit-tested.
//
// Two independent bits of math:
//   1. the catch roll  — a size skewed small, with a rare large tail
//   2. the timing ring — a green sector you must lock the spinning hand inside,
//      three times, with the window shrinking and the hand speeding up each hit.

export const FISH_MIN = 4; // inches — the smallest a catch can be
export const FISH_MAX = 48; // inches — the trophy ceiling
export const HITS_REQUIRED = 3; // green locks needed to land a fish

export const SECTOR_BASE = 90; // green arc width (deg) on the first lock
export const SECTOR_STEP = 18; // arc narrows this much per successful lock
export const SECTOR_MIN = 40; // never narrower than this
export const SPIN_BASE = 180; // hand speed (deg/s) on the first lock
export const SPIN_STEP = 70; // hand speeds up this much per successful lock

export interface Fish {
  /** Length in inches, within [FISH_MIN, FISH_MAX]. */
  size: number;
  /** Where the catch landed in the possible range, 0 (min) … 1 (max). */
  fraction: number;
  /** Flavour label keyed off the fraction. */
  species: string;
}

function speciesFor(fraction: number): string {
  if (fraction < 0.2) return 'Minnow';
  if (fraction < 0.45) return 'Perch';
  if (fraction < 0.7) return 'Bass';
  if (fraction < 0.9) return 'Pike';
  return 'Trophy Catch';
}

/** Roll a catch. The cubic skew makes small fish common and big fish a lucky
 *  tail event. `rng` returns a value in [0,1); injectable for tests. */
export function rollFishSize(rng: () => number = Math.random): Fish {
  const fraction = Math.pow(rng(), 3); // bias toward small
  const size = FISH_MIN + (FISH_MAX - FISH_MIN) * fraction;
  return { size, fraction, species: speciesFor(fraction) };
}

/** Green arc width (degrees) for the upcoming lock, given locks already made. */
export function sectorSizeForHit(hits: number): number {
  return Math.max(SECTOR_MIN, SECTOR_BASE - hits * SECTOR_STEP);
}

/** Hand speed (degrees/second) for the upcoming lock. */
export function spinSpeedForHit(hits: number): number {
  return SPIN_BASE + hits * SPIN_STEP;
}

/** Random green-sector start angle in [0,360). */
export function randomSectorStart(rng: () => number = Math.random): number {
  return rng() * 360;
}

/** Is the hand (angle, deg) inside the green sector [start, start+size)?
 *  Handles the wrap across 360°. */
export function isWithinSector(angle: number, start: number, size: number): boolean {
  const rel = (((angle - start) % 360) + 360) % 360;
  return rel < size;
}
