import { describe, expect, it } from 'vitest';
import { breakRegion, cellAt, cellXY, dilate, effort, gridSize, HITS_TO_BREAK, nameCells, neighbours } from './portal';
import { planVines } from './vines';

describe('the wall grid', () => {
  const cell = 14;

  it('matches the hero shader: odd rows shifted half a cell, rows √3/2 apart', () => {
    expect(cellXY(cell, 2, 0)).toEqual([28, 0]);
    const [x, y] = cellXY(cell, 2, 1);
    expect(x).toBeCloseTo(35);
    expect(y).toBeCloseTo(14 * 0.8660254);
  });

  it('finds the cell under a point', () => {
    const { cols, rows } = gridSize(400, 300, cell);
    const [x, y] = cellXY(cell, 5, 7);
    expect(cellAt(cell, cols, rows, x + 2, y - 2)).toBe(7 * cols + 5);
  });

  it('reads the name from the engine ink, one texel per hexagon', () => {
    const cols = 6, rows = 4, inkW = 14, inkH = 6, base = new Float32Array(inkW * inkH);
    base[1 * inkW + 2 * 3 + 1] = 1; // row 1 is odd, so cell 3 is texel 7
    const name = nameCells({ cell, inkW, inkH, base }, cols, rows);
    expect([...name].reduce((a, b) => a + b, 0)).toBe(1);
    expect(name[1 * cols + 3]).toBe(1);
  });

  it('gives every inner cell six neighbours, all one cell away', () => {
    const cols = 10, rows = 10;
    for (const id of [4 * cols + 4, 5 * cols + 4]) {
      const n = neighbours(id, cols, rows);
      expect(n).toHaveLength(6);
      const [x, y] = cellXY(cell, id % cols, (id / cols) | 0);
      for (const k of n) {
        const [a, b] = cellXY(cell, k % cols, (k / cols) | 0);
        expect(Math.hypot(a - x, b - y)).toBeCloseTo(cell, 4);
      }
    }
  });

  it('dilates a mask by one cell', () => {
    const cols = 10, rows = 10, mask = new Uint8Array(cols * rows);
    mask[5 * cols + 5] = 1;
    const out = dilate(mask, cols, rows);
    expect([...out].reduce((a, b) => a + b, 0)).toBe(7);
  });

  it('breaks the name and the wall round it as one connected slab, not the whole screen', () => {
    const cols = 60, rows = 30, mask = new Uint8Array(cols * rows);
    // Two "letters" with a wide gap between them.
    for (let j = 13; j <= 17; j++) { mask[j * cols + 15] = 1; mask[j * cols + 16] = 1; mask[j * cols + 40] = 1; mask[j * cols + 41] = 1; }
    const out = breakRegion(mask, cols, rows, cell);
    for (let id = 0; id < mask.length; id++) if (mask[id]) expect(out[id]).toBe(1);
    // The gap between the letters goes too.
    expect(out[15 * cols + 28]).toBe(1);
    // One piece: flood from a name cell reaches every breakable cell.
    const seen = new Uint8Array(out.length), stack = [13 * cols + 15];
    seen[stack[0]] = 1;
    while (stack.length) for (const n of neighbours(stack.pop()!, cols, rows)) if (out[n] && !seen[n]) { seen[n] = 1; stack.push(n); }
    expect(seen.reduce((a, b) => a + b, 0)).toBe(out.reduce((a, b) => a + b, 0));
    // But the rest of the screen stays put.
    expect(out[0]).toBe(0);
    expect(out[2 * cols + 28]).toBe(0);
    expect(out[15 * cols + 2]).toBe(0);
  });

  it('asks for the same effort on small cells as on large ones', () => {
    expect(effort(14).min).toBe(4);
    expect(effort(7).min).toBeGreaterThan(effort(14).min);
    expect(HITS_TO_BREAK).toBe(7);
  });
});

describe('the vines', () => {
  const name = Array.from({ length: 12 }, (_, i) => ({ x: 200 + i * 35, y: 300 + (i % 3) * 10 }));

  it('are the same on both pages for the same name and screen', () => {
    const a = planVines(800, 600, name), b = planVines(800, 600, name);
    expect(a.segs.length).toBeGreaterThan(100);
    expect(a.leaves.length).toBe(b.leaves.length);
    expect(a.segs[50]).toEqual(b.segs[50]);
  });

  it('grow out of the whole name, not one point', () => {
    const { segs } = planVines(800, 600, name);
    const starts = segs.filter((s) => s.T < 0.32).map((s) => s.ax);
    expect(Math.max(...starts) - Math.min(...starts)).toBeGreaterThan(250);
  });

  it('carpet the whole screen with leaves', () => {
    const { leaves } = planVines(800, 600, name);
    for (const [x, y] of [[0, 0], [799, 0], [0, 599], [799, 599], [400, 300]]) {
      expect(leaves.some((l) => Math.hypot(l.x - x, l.y - y) < l.size * 0.45)).toBe(true);
    }
  });
});
