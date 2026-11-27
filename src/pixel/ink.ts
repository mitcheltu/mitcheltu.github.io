import type { Fluid } from './fluid';

/**
 * The name, as a field the air can carry.
 *
 * One value per hexagon: texel (a, b) sits at CSS (a * cell/2, b * cell·√3/2),
 * which lands exactly on every hexagon centre of the home view (the other
 * half of the texels fall between hexagons and are simply never shown). So at
 * rest the name renders exactly as the mask, cell for cell.
 *
 * Each frame the ink is advected by the fluid velocity and relaxed back toward
 * the mask, so the cursor (or the fan) smears the letters away like cloud and
 * the name slowly re-forms in its place.
 */
export interface Ink {
  w: number;
  h: number;
  /** Texel spacing in CSS pixels. */
  tx: number;
  ty: number;
  cur: Float32Array;
  base: Float32Array;
  tmp: Float32Array;
}

export function createInk(viewW: number, viewH: number, cellCss: number): Ink {
  const tx = cellCss * 0.5, ty = cellCss * 0.8660254;
  const w = Math.ceil(viewW / tx) + 2, h = Math.ceil(viewH / ty) + 2;
  const n = w * h;
  return { w, h, tx, ty, cur: new Float32Array(n), base: new Float32Array(n), tmp: new Float32Array(n) };
}

/** Fill the resting shape from a sampler over CSS coordinates (0..1 values). */
export function setInkBase(ink: Ink, at: (x: number, y: number) => number): void {
  for (let b = 0; b < ink.h; b++) for (let a = 0; a < ink.w; a++) ink.base[b * ink.w + a] = at(a * ink.tx, b * ink.ty);
}

function bilinear(a: Float32Array, w: number, h: number, x: number, y: number): number {
  if (x < 0 || y < 0 || x > w - 1 || y > h - 1) return 0;
  const i = Math.min(w - 2, x | 0), j = Math.min(h - 2, y | 0), fx = x - i, fy = y - j, k = j * w + i;
  return a[k] * (1 - fx) * (1 - fy) + a[k + 1] * fx * (1 - fy) + a[k + w] * (1 - fx) * fy + a[k + w + 1] * fx * fy;
}

/**
 * Carry the ink with the air for `dt` seconds (when `advect`), then relax it
 * toward the resting shape at `relax` per second. The fluid grid is in the
 * same screen space as the home view, with cells of cellW × cellH CSS px.
 */
export function stepInk(ink: Ink, f: Fluid | null, cellW: number, cellH: number, dt: number, relax: number, advect: boolean): void {
  const { w, h, tx, ty, cur, base, tmp } = ink;
  if (advect && f) {
    const { nx, ny, u, v } = f;
    let moved = false;
    for (let b = 0; b < h; b++) {
      const y = b * ty, fy = y / cellH - 0.5;
      for (let a = 0; a < w; a++) {
        const k = b * w + a, x = a * tx, fx = x / cellW - 0.5;
        const vx = bilinear(u, nx, ny, Math.max(0, Math.min(nx - 1, fx)), Math.max(0, Math.min(ny - 1, fy))) * cellW * dt;
        const vy = bilinear(v, nx, ny, Math.max(0, Math.min(nx - 1, fx)), Math.max(0, Math.min(ny - 1, fy))) * cellH * dt;
        if (vx * vx + vy * vy < 1e-4) { tmp[k] = cur[k]; continue; }
        moved = true;
        tmp[k] = bilinear(cur, w, h, (x - vx) / tx, (y - vy) / ty);
      }
    }
    if (moved) cur.set(tmp);
  }
  const r = Math.min(1, dt * relax);
  for (let k = 0; k < cur.length; k++) cur[k] += (base[k] - cur[k]) * r;
}
