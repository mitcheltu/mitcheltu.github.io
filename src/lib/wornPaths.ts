// Worn paths — the world's cheapest contribution mechanic, and the only one
// with no moderation surface at all, because it accepts no text.
//
// Where people actually walk, the grass thins and dirt shows. After enough
// visitors the desire lines are a genuine portrait of how the world gets
// explored, and nobody had to type anything for it to happen.
//
// Pure: grid indexing, accumulation and normalization. No fetch, no React.

import { WORLD_RADIUS } from '@/scene/player/terrain';

/** Cells per side. 128² = 16,384 bytes, which is a trivial payload and a
 *  power-of-two texture. */
export const GRID_SIZE = 128;

/** World-space extent the grid covers (a square containing the walkable disc). */
export const GRID_EXTENT = WORLD_RADIUS * 2;

export const GRID_CELLS = GRID_SIZE * GRID_SIZE;

/** Wear is stored per cell as one byte, so it saturates rather than overflows. */
export const MAX_WEAR = 255;

/** Most cells a single flush may touch. Caps how much one visitor can write
 *  in one request; walking for 30s at ~3.4 u/s crosses far fewer than this. */
export const MAX_CELLS_PER_FLUSH = 512;

/**
 * Grid cell index for a world position, or -1 if it falls outside the grid.
 *
 * The grid is indexed row-major with +x running along a row and +z down the
 * rows, so cell = row * GRID_SIZE + col.
 */
export function cellIndex(x: number, z: number): number {
  const half = GRID_EXTENT / 2;
  const col = Math.floor(((x + half) / GRID_EXTENT) * GRID_SIZE);
  const row = Math.floor(((z + half) / GRID_EXTENT) * GRID_SIZE);
  if (col < 0 || col >= GRID_SIZE || row < 0 || row >= GRID_SIZE) return -1;
  return row * GRID_SIZE + col;
}

/** World-space centre of a cell. Inverse of cellIndex, up to cell size. */
export function cellCentre(index: number): { x: number; z: number } {
  const half = GRID_EXTENT / 2;
  const cell = GRID_EXTENT / GRID_SIZE;
  const col = index % GRID_SIZE;
  const row = Math.floor(index / GRID_SIZE);
  return {
    x: -half + (col + 0.5) * cell,
    z: -half + (row + 0.5) * cell,
  };
}

export function isValidIndex(index: number): boolean {
  return Number.isInteger(index) && index >= 0 && index < GRID_CELLS;
}

export function emptyGrid(): Uint8Array {
  return new Uint8Array(GRID_CELLS);
}

/**
 * Apply a batch of cell hits to a grid, in place.
 *
 * Invalid indices are skipped rather than thrown on: this consumes data posted
 * by a browser, and one bad index should not reject an otherwise fine flush.
 * Values saturate at MAX_WEAR, so a cell can never wrap around to unworn.
 *
 * Returns how many hits were actually applied.
 */
export function applyHits(
  grid: Uint8Array,
  indices: readonly number[],
  limit = MAX_CELLS_PER_FLUSH,
): number {
  let applied = 0;
  for (const i of indices) {
    if (applied >= limit) break;
    if (!isValidIndex(i)) continue;
    if (grid[i] < MAX_WEAR) grid[i] += 1;
    applied += 1;
  }
  return applied;
}

/**
 * Normalize raw wear counts into 0…255 display values.
 *
 * Log-scaled against the observed maximum, for two reasons:
 *
 *  - the first few visitors are visible immediately, instead of waiting for
 *    someone to walk a cell a hundred times before it registers;
 *  - a spammer who hammers one route only saturates their own trail. Normalizing
 *    against the max means their contribution cannot flatten everyone else's
 *    paths into invisibility, which a linear scale would.
 */
export function normalize(grid: Uint8Array): Uint8Array {
  const out = new Uint8Array(grid.length);
  let max = 0;
  for (const v of grid) if (v > max) max = v;
  if (max === 0) return out;

  const denom = Math.log1p(max);
  for (let i = 0; i < grid.length; i++) {
    if (grid[i] === 0) continue;
    out[i] = Math.round((Math.log1p(grid[i]) / denom) * 255);
  }
  return out;
}

export function encodeGrid(grid: Uint8Array): string {
  return Buffer.from(grid).toString('base64');
}

/** Decode a stored grid. Returns a fresh empty grid if the payload is missing
 *  or the wrong length, so a corrupt row degrades to "nobody has walked here"
 *  rather than crashing the world. */
export function decodeGrid(encoded: string | null | undefined): Uint8Array {
  if (!encoded) return emptyGrid();
  try {
    const buf = Buffer.from(encoded, 'base64');
    if (buf.length !== GRID_CELLS) return emptyGrid();
    return new Uint8Array(buf);
  } catch {
    return emptyGrid();
  }
}
