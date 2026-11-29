// Pure fishing rules: no React, no three.js, every random draw injectable, so
// the whole game can be simulated in a test.
//
// A catch has three beats:
//   1. Cast   — hold to wind up, release to throw. The power swings up and down
//               while you hold, so a long cast takes timing. Farther out, the
//               bigger and rarer the fish.
//   2. Bite   — watch the bobber. Fish nibble first (small twitches) and then
//               bite (it plunges under). Strike on the bite and you hook it;
//               strike on a nibble and you scare it off; wait too long and it
//               takes the bait.
//   3. Fight  — hold to reel. Reeling raises the line's tension; the fish fights
//               back in surges. Too tight and the line snaps, too slack for too
//               long and it slips the hook. Bring it all the way in to land it.

export const FISH_MIN = 4; // inches: the smallest a catch can be
export const FISH_MAX = 48; // inches: the trophy ceiling

export interface Species {
  id: 'minnow' | 'perch' | 'bass' | 'pike' | 'koi';
  name: string;
  /** Body and fin colours. */
  color: string;
  fin: string;
  min: number;
  max: number;
  /** 0..1: how hard it fights. */
  strength: number;
  /** How likely it is at a cast distance d (0 near, 1 far). */
  weight: (d: number) => number;
}

export const SPECIES: readonly Species[] = [
  { id: 'minnow', name: 'Minnow', color: '#c9d6de', fin: '#8fa3b0', min: 4, max: 8, strength: 0.15, weight: (d) => 1.4 - 1.2 * d },
  { id: 'perch', name: 'Perch', color: '#e3b84c', fin: '#d9736a', min: 7, max: 15, strength: 0.35, weight: () => 0.9 },
  { id: 'bass', name: 'Bass', color: '#6f9a4a', fin: '#46682e', min: 12, max: 25, strength: 0.6, weight: (d) => 0.3 + 0.9 * d },
  { id: 'pike', name: 'Pike', color: '#8aa36a', fin: '#5b6f42', min: 20, max: 42, strength: 0.85, weight: (d) => 0.05 + 0.9 * d * d },
  { id: 'koi', name: 'Golden Koi', color: '#ffb347', fin: '#ffffff', min: 18, max: 48, strength: 0.7, weight: (d) => 0.03 + 0.07 * d },
];

export interface Fish {
  species: Species;
  /** Length in inches, within the species' range and [FISH_MIN, FISH_MAX]. */
  size: number;
  /** Where the catch lands in the whole possible range, 0 (min) … 1 (max). */
  fraction: number;
}

// ------------------------------------------------------------------- cast

/** Power while winding up: a triangle wave, 0 → 1 → 0, one full swing every 1.3 s. */
export function castPower(heldSeconds: number): number {
  const p = (heldSeconds / 1.3) % 1;
  return p < 0.5 ? p * 2 : 2 - p * 2;
}

/** Below this, the cast flops at your feet and does not count. */
export const MIN_CAST = 0.08;

// ------------------------------------------------------------------- what bites

export function pickSpecies(distance: number, rng: () => number = Math.random): Species {
  const d = Math.min(1, Math.max(0, distance));
  const weights = SPECIES.map((s) => Math.max(0, s.weight(d)));
  let roll = rng() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < SPECIES.length; i++) {
    roll -= weights[i];
    if (roll < 0) return SPECIES[i];
  }
  return SPECIES[SPECIES.length - 1];
}

/** A fish of a species: most are middling, big ones are a lucky tail. */
export function rollFish(species: Species, rng: () => number = Math.random): Fish {
  const size = species.min + (species.max - species.min) * Math.pow(rng(), 1.7);
  return { species, size, fraction: (size - FISH_MIN) / (FISH_MAX - FISH_MIN) };
}

// ------------------------------------------------------------------- the bite

/** How long the bobber stays under on a real bite: strike inside this. */
export const BITE_WINDOW = 0.8;

/** When things happen after the bobber lands: nibbles (fake-outs), then the bite. Seconds. */
export interface BitePlan {
  nibbles: number[];
  bite: number;
}

export function planBite(rng: () => number = Math.random): BitePlan {
  let t = 1.4 + rng() * 2.6;
  const nibbles: number[] = [];
  const count = Math.floor(rng() * 4); // 0..3 fake-outs
  for (let k = 0; k < count; k++) {
    nibbles.push(t);
    t += 0.6 + rng() * 1.1;
  }
  return { nibbles, bite: t };
}

export type Strike = 'hooked' | 'spooked' | 'early' | 'late';

/**
 * What a strike at `t` seconds after landing does. On the bite: hooked. Within
 * a moment of a nibble: the fish is spooked. Any other time it just pulls the
 * line a little (early). After the bite's window it is too late.
 */
export function strike(plan: BitePlan, t: number): Strike {
  if (t >= plan.bite && t <= plan.bite + BITE_WINDOW) return 'hooked';
  if (t > plan.bite + BITE_WINDOW) return 'late';
  if (plan.nibbles.some((n) => t >= n && t <= n + 0.45)) return 'spooked';
  return 'early';
}

// ------------------------------------------------------------------- the fight

/** Tension bands: in the green between these, slack below, snapping above 1. */
export const TENSION_SLACK = 0.18;
export const TENSION_HIGH = 0.82;
/** How long the line may sit slack before the fish slips away. */
export const SLACK_LIMIT = 1.6;

export interface Fight {
  /** 1 where it was hooked, 0 at your feet. */
  distance: number;
  /** 0 slack … 1 snaps. */
  tension: number;
  /** Seconds left in the current surge (0 when calm). */
  surge: number;
  /** Seconds the line has been slack. */
  slack: number;
  outcome: 'landed' | 'snapped' | 'escaped' | null;
}

export function startFight(): Fight {
  return { distance: 1, tension: 0.4, surge: 0, slack: 0, outcome: null };
}

/** Advance the fight by dt seconds, reeling or not. */
export function stepFight(f: Fight, species: Species, reeling: boolean, dt: number, rng: () => number = Math.random): Fight {
  if (f.outcome) return f;
  const s = species.strength;
  let surge = Math.max(0, f.surge - dt);
  // A new run for it, more often and for longer the stronger the fish.
  if (surge === 0 && rng() < dt * (0.15 + s * 0.35)) surge = 0.4 + rng() * (0.3 + s * 0.5);
  const pulling = surge > 0 ? 1 : 0;

  let tension = f.tension;
  let distance = f.distance;
  if (reeling) {
    tension += dt * (0.45 + pulling * (0.4 + s * 1.3));
    distance -= dt * (0.3 - 0.1 * s) * (pulling ? 0.25 : 1);
  } else {
    tension -= dt * (0.55 - pulling * (0.3 + s * 0.45));
    distance += dt * pulling * (0.03 + s * 0.06);
  }
  tension = Math.max(0, tension);
  distance = Math.min(1.25, Math.max(0, distance));
  const slack = tension < TENSION_SLACK ? f.slack + dt : 0;

  let outcome: Fight['outcome'] = null;
  if (tension >= 1) outcome = 'snapped';
  else if (slack >= SLACK_LIMIT || distance >= 1.25) outcome = 'escaped';
  else if (distance <= 0) outcome = 'landed';
  return { distance, tension: Math.min(1, tension), surge, slack, outcome };
}
