import { describe, expect, it } from 'vitest';
import { hexFanSprite } from './hexFan';

const count = (d: string) => (d.match(/Z/g) ?? []).length;

describe('hexFanSprite', () => {
  it('builds the fan from hexagons, with the same disc in every frame', () => {
    const s = hexFanSprite(6);
    expect(count(s.cage)).toBeGreaterThan(10);
    expect(count(s.hub)).toBeGreaterThan(0);
    const totals = s.body.map((b, i) => count(b) + count(s.blades[i]));
    expect(new Set(totals).size).toBe(1);
  });

  it('turns the blades from frame to frame', () => {
    const s = hexFanSprite(6);
    expect(count(s.blades[0])).toBeGreaterThan(5);
    expect(s.blades[1]).not.toBe(s.blades[0]);
  });
});
