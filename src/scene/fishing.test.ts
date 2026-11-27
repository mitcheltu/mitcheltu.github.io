import { describe, it, expect } from 'vitest';
import {
  rollFishSize,
  sectorSizeForHit,
  spinSpeedForHit,
  isWithinSector,
  FISH_MIN,
  FISH_MAX,
  SECTOR_BASE,
  SECTOR_MIN,
  HITS_REQUIRED,
} from './fishing';

describe('rollFishSize', () => {
  it('stays within the size range for the extremes of rng', () => {
    expect(rollFishSize(() => 0).size).toBeCloseTo(FISH_MIN);
    // rng() returns < 1, so size approaches but never exceeds FISH_MAX
    const big = rollFishSize(() => 0.9999999);
    expect(big.size).toBeLessThanOrEqual(FISH_MAX);
    expect(big.size).toBeGreaterThan(FISH_MIN);
  });

  it('fraction equals normalized size and skews small', () => {
    const f = rollFishSize(() => 0.5); // 0.5^3 = 0.125
    expect(f.fraction).toBeCloseTo(0.125);
    expect(f.fraction).toBeCloseTo((f.size - FISH_MIN) / (FISH_MAX - FISH_MIN));
  });

  it('labels a trophy only for a near-maximal roll', () => {
    expect(rollFishSize(() => 0.2).species).toBe('Minnow');
    expect(rollFishSize(() => 0.999).species).toBe('Trophy Catch');
  });
});

describe('difficulty ramp', () => {
  it('narrows the green sector each hit but never below the floor', () => {
    expect(sectorSizeForHit(0)).toBe(SECTOR_BASE);
    expect(sectorSizeForHit(1)).toBeLessThan(SECTOR_BASE);
    expect(sectorSizeForHit(HITS_REQUIRED + 5)).toBe(SECTOR_MIN);
  });

  it('speeds the hand up each hit', () => {
    expect(spinSpeedForHit(1)).toBeGreaterThan(spinSpeedForHit(0));
  });
});

describe('isWithinSector', () => {
  it('matches inside the arc and rejects outside', () => {
    expect(isWithinSector(30, 0, 90)).toBe(true);
    expect(isWithinSector(120, 0, 90)).toBe(false);
  });

  it('handles wrap across 360', () => {
    expect(isWithinSector(10, 350, 40)).toBe(true); // 10 is 20deg into the arc
    expect(isWithinSector(340, 350, 40)).toBe(false);
  });
});
