import { describe, expect, it } from 'vitest';
import { fillCloud } from './cloud';
import { createNoise } from './noise';

describe('fillCloud', () => {
  it('fills every cell with a 0..1 density that drifts over time', () => {
    const n = createNoise(4), a = new Float32Array(30 * 20), b = new Float32Array(30 * 20);
    fillCloud(a, 30, 20, 15, 15, 0, n);
    fillCloud(b, 30, 20, 15, 15, 5, n);
    expect(Math.min(...a)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...a)).toBeLessThanOrEqual(1);
    expect(a.some((v, i) => Math.abs(v - b[i]) > 0.01)).toBe(true);
  });
});

describe('fillCloud over the map', () => {
  it('matches the home view exactly when the camera is home', () => {
    const n = createNoise(4), a = new Float32Array(30 * 20), b = new Float32Array(30 * 20);
    fillCloud(a, 30, 20, 15, 15, 2, n);
    fillCloud(b, 30, 20, 15, 15, 2, n, { cx: 225, cy: 150, zoom: 1, w: 450, h: 300 });
    b.forEach((v, i) => expect(v).toBeCloseTo(a[i], 6));
  });

  it('shows the same cloud at the same world point however the camera got there', () => {
    const n = createNoise(4), a = new Float32Array(30 * 20), b = new Float32Array(30 * 20);
    fillCloud(a, 30, 20, 15, 15, 2, n, { cx: 5000, cy: 900, zoom: 1, w: 450, h: 300 });
    // Shift the camera by exactly 3 cells: the pattern shifts by 3 cells.
    fillCloud(b, 30, 20, 15, 15, 2, n, { cx: 5045, cy: 900, zoom: 1, w: 450, h: 300 });
    for (let i = 0; i < 27; i++) expect(b[5 * 30 + i]).toBeCloseTo(a[5 * 30 + i + 3], 6);
  });
});
