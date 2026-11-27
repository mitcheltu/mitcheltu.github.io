import { describe, expect, it } from 'vitest';
import { createFluid, remap } from './fluid';
import { createInk, setInkBase, stepInk } from './ink';

const letter = (x: number, y: number) => (x > 100 && x < 160 && y > 80 && y < 140 ? 1 : 0);

describe('ink (the name)', () => {
  it('puts one texel on every home hexagon centre', () => {
    const ink = createInk(300, 200, 14);
    expect(ink.tx).toBe(7);
    expect(ink.ty).toBeCloseTo(12.124, 3);
    // Hexagon centres sit at x = k * cell/2 and y = k * cell * √3/2.
    expect(ink.w * ink.tx).toBeGreaterThanOrEqual(300);
    expect(ink.h * ink.ty).toBeGreaterThanOrEqual(200);
  });

  it('stays put in still air and is carried away by wind', () => {
    const ink = createInk(300, 200, 14);
    setInkBase(ink, letter);
    ink.cur.set(ink.base);
    const still = createFluid(30, 20);
    stepInk(ink, still, 10, 10, 1 / 60, 0.3, true);
    expect(Array.from(ink.cur)).toEqual(Array.from(ink.base));

    const wind = createFluid(30, 20);
    wind.u.fill(20); // 20 cells/s = 200 px/s to the right
    for (let i = 0; i < 20; i++) stepInk(ink, wind, 10, 10, 1 / 60, 0, true);
    const sum = (lo: number, hi: number) => { let s = 0; for (let b = 0; b < ink.h; b++) for (let a = 0; a < ink.w; a++) { const x = a * ink.tx; if (x >= lo && x < hi) s += ink.cur[b * ink.w + a]; } return s; };
    expect(sum(170, 240)).toBeGreaterThan(sum(100, 130));
  });

  it('re-forms where it belongs once the air settles', () => {
    const ink = createInk(300, 200, 14);
    setInkBase(ink, letter);
    ink.cur.fill(0);
    for (let i = 0; i < 60 * 12; i++) stepInk(ink, null, 10, 10, 1 / 60, 0.32, false);
    const err = ink.cur.reduce((m, v, k) => Math.max(m, Math.abs(v - ink.base[k])), 0);
    expect(err).toBeLessThan(0.05);
  });
});

describe('remap (camera moves)', () => {
  it('shifts the cloud with the map and fills new edges from the base', () => {
    const f = createFluid(10, 4);
    for (let i = 0; i < 10; i++) for (let j = 0; j < 4; j++) f.dye[j * 10 + i] = i / 10;
    f.base.fill(0.9);
    remap(f, 2, 0, 1); // camera moved right by two cells
    expect(f.dye[0]).toBeCloseTo(0.2, 5);
    expect(f.dye[9]).toBeCloseTo(0.9, 5);
  });
});
