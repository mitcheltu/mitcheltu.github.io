import { describe, it, expect } from 'vitest';
import {
  BITE_WINDOW,
  castPower,
  FISH_MAX,
  FISH_MIN,
  pickSpecies,
  planBite,
  rollFish,
  SPECIES,
  startFight,
  stepFight,
  strike,
  type Fight,
  type Species,
} from './fishing';

const seq = (...values: number[]) => { let i = 0; return () => values[i++ % values.length]; };
const byId = (id: Species['id']) => SPECIES.find((s) => s.id === id)!;

describe('cast', () => {
  it('swings the power up and back down while you hold', () => {
    expect(castPower(0)).toBe(0);
    expect(castPower(0.65)).toBeCloseTo(1);
    expect(castPower(1.3)).toBeCloseTo(0, 6);
    expect(castPower(0.3)).toBeGreaterThan(castPower(0.1));
  });
});

describe('what bites', () => {
  it('keeps every fish inside the board bounds', () => {
    for (const s of SPECIES) {
      expect(s.min).toBeGreaterThanOrEqual(FISH_MIN);
      expect(s.max).toBeLessThanOrEqual(FISH_MAX);
      for (const r of [0, 0.5, 0.999]) {
        const f = rollFish(s, () => r);
        expect(f.size).toBeGreaterThanOrEqual(s.min);
        expect(f.size).toBeLessThanOrEqual(s.max);
        expect(f.fraction).toBeCloseTo((f.size - FISH_MIN) / (FISH_MAX - FISH_MIN));
      }
    }
  });

  it('gives minnows close in and pike far out', () => {
    const count = (d: number, id: string) => {
      let n = 0;
      for (let k = 0; k < 400; k++) if (pickSpecies(d, () => (k + 0.5) / 400).id === id) n++;
      return n;
    };
    expect(count(0, 'minnow')).toBeGreaterThan(count(1, 'minnow'));
    expect(count(1, 'pike')).toBeGreaterThan(count(0, 'pike'));
    expect(count(1, 'koi')).toBeGreaterThan(0);
  });
});

describe('the bite', () => {
  it('nibbles before it bites, a few seconds after landing', () => {
    const plan = planBite(seq(0.5, 0.9, 0.5, 0.5, 0.5));
    expect(plan.nibbles.length).toBe(3);
    for (const n of plan.nibbles) expect(n).toBeLessThan(plan.bite);
    expect(plan.bite).toBeGreaterThan(1.4);
  });

  it('hooks on the bite, scares it on a nibble, and is too late after the window', () => {
    const plan = { nibbles: [2], bite: 4 };
    expect(strike(plan, 4.2)).toBe('hooked');
    expect(strike(plan, 2.1)).toBe('spooked');
    expect(strike(plan, 1)).toBe('early');
    expect(strike(plan, 4 + BITE_WINDOW + 0.1)).toBe('late');
  });
});

describe('the fight', () => {
  const run = (species: Species, reelFor: (f: Fight, t: number) => boolean, calm = true) => {
    let f = startFight();
    for (let t = 0; t < 60 && !f.outcome; t += 0.05) f = stepFight(f, species, reelFor(f, t), 0.05, calm ? () => 0.99 : Math.random);
    return f;
  };

  it('lands a fish if you keep the line in the green', () => {
    expect(run(byId('perch'), (f) => f.tension < 0.6).outcome).toBe('landed');
  });

  it('snaps if you never let up', () => {
    expect(run(byId('bass'), () => true).outcome).toBe('snapped');
  });

  it('loses the fish if the line stays slack', () => {
    expect(run(byId('minnow'), () => false).outcome).toBe('escaped');
  });

  it('pulls harder in a surge, the stronger the fish', () => {
    const surging = { ...startFight(), surge: 1 };
    const weak = stepFight(surging, byId('minnow'), true, 0.1, () => 0.99);
    const strong = stepFight(surging, byId('pike'), true, 0.1, () => 0.99);
    expect(strong.tension).toBeGreaterThan(weak.tension);
  });
});
