import { describe, it, expect } from 'vitest';
import {
  cellIndex,
  cellCentre,
  isValidIndex,
  emptyGrid,
  applyHits,
  normalize,
  encodeGrid,
  decodeGrid,
  GRID_SIZE,
  GRID_CELLS,
  GRID_EXTENT,
  MAX_WEAR,
  MAX_CELLS_PER_FLUSH,
} from './wornPaths';

describe('cellIndex', () => {
  it('maps the origin to the middle of the grid', () => {
    const i = cellIndex(0, 0);
    expect(isValidIndex(i)).toBe(true);
    const c = cellCentre(i);
    const cell = GRID_EXTENT / GRID_SIZE;
    expect(Math.abs(c.x)).toBeLessThanOrEqual(cell);
    expect(Math.abs(c.z)).toBeLessThanOrEqual(cell);
  });

  it('increases along +x within a row and by a row along +z', () => {
    const cell = GRID_EXTENT / GRID_SIZE;
    const a = cellIndex(0, 0);
    expect(cellIndex(cell, 0)).toBe(a + 1);
    expect(cellIndex(0, cell)).toBe(a + GRID_SIZE);
  });

  it('rejects positions outside the covered square', () => {
    const beyond = GRID_EXTENT;
    expect(cellIndex(beyond, 0)).toBe(-1);
    expect(cellIndex(0, -beyond)).toBe(-1);
  });

  it('round-trips through cellCentre to the same cell', () => {
    for (const [x, z] of [[0, 0], [12.5, -30], [-88, 41], [7, 7]]) {
      const i = cellIndex(x, z);
      const c = cellCentre(i);
      expect(cellIndex(c.x, c.z)).toBe(i);
    }
  });
});

describe('applyHits', () => {
  it('increments the cells it is given', () => {
    const g = emptyGrid();
    applyHits(g, [5, 5, 9]);
    expect(g[5]).toBe(2);
    expect(g[9]).toBe(1);
    expect(g[0]).toBe(0);
  });

  it('skips invalid indices instead of throwing', () => {
    const g = emptyGrid();
    const applied = applyHits(g, [-1, GRID_CELLS, 1.5, NaN, 3]);
    expect(applied).toBe(1);
    expect(g[3]).toBe(1);
  });

  it('saturates rather than wrapping past the byte maximum', () => {
    const g = emptyGrid();
    applyHits(g, new Array(400).fill(0), 400);
    expect(g[0]).toBe(MAX_WEAR);
    applyHits(g, [0]);
    expect(g[0]).toBe(MAX_WEAR);
  });

  it('caps how much one flush may write', () => {
    const g = emptyGrid();
    const many = Array.from({ length: MAX_CELLS_PER_FLUSH + 50 }, (_, i) => i);
    const applied = applyHits(g, many);
    expect(applied).toBe(MAX_CELLS_PER_FLUSH);
    expect(g[MAX_CELLS_PER_FLUSH]).toBe(0);
  });
});

describe('normalize', () => {
  it('returns all zeroes for an untouched world', () => {
    expect(normalize(emptyGrid()).every((v) => v === 0)).toBe(true);
  });

  it('drives the most-walked cell to full wear', () => {
    const g = emptyGrid();
    g[10] = 40;
    g[11] = 5;
    const n = normalize(g);
    expect(n[10]).toBe(255);
    expect(n[11]).toBeGreaterThan(0);
    expect(n[11]).toBeLessThan(255);
  });

  it('leaves untrodden cells untouched', () => {
    const g = emptyGrid();
    g[10] = 40;
    expect(normalize(g)[0]).toBe(0);
  });

  it('keeps a single visitor clearly visible next to a heavy trail', () => {
    // The point of the log scale. Linearly, one pass against a 200-pass trail
    // would render at 1/255 — invisible. A spammer must not be able to erase
    // everyone else's paths just by walking their own a lot.
    const g = emptyGrid();
    g[0] = 200; // the spammer
    g[1] = 1; // a first-time visitor
    const n = normalize(g);
    expect(n[0]).toBe(255);
    expect(n[1]).toBeGreaterThan(30);
  });

  it('is monotonic in wear', () => {
    const g = emptyGrid();
    g[0] = 1;
    g[1] = 5;
    g[2] = 50;
    const n = normalize(g);
    expect(n[0]).toBeLessThan(n[1]);
    expect(n[1]).toBeLessThan(n[2]);
  });
});

describe('encode/decode', () => {
  it('round-trips a grid', () => {
    const g = emptyGrid();
    g[0] = 3;
    g[GRID_CELLS - 1] = 250;
    const back = decodeGrid(encodeGrid(g));
    expect(back[0]).toBe(3);
    expect(back[GRID_CELLS - 1]).toBe(250);
    expect(back.length).toBe(GRID_CELLS);
  });

  it('degrades to an empty world rather than throwing on bad input', () => {
    expect(decodeGrid(null).length).toBe(GRID_CELLS);
    expect(decodeGrid(undefined).every((v) => v === 0)).toBe(true);
    expect(decodeGrid('not-a-grid').every((v) => v === 0)).toBe(true);
  });
});
