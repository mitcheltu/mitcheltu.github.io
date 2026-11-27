import type { Noise } from './noise';

/** Which part of the endless map the fluid grid is looking at. */
export interface CloudView {
  /** World point at the centre of the view. */
  cx: number;
  cy: number;
  zoom: number;
  /** View size, CSS pixels. */
  w: number;
  h: number;
}

/**
 * The resting cloud: domain-warped fbm, drifting slowly. Evaluated once per
 * fluid cell (never per hexagon or pixel), into `out`, for the dye to relax
 * toward. `drift` is just elapsed seconds; there are no gusts.
 *
 * The cloud is a function of world position, so it is one endless map: the
 * camera can fly anywhere and zoom without the pattern ever repeating or
 * jumping. Without a view, world = screen (the home view).
 */
export function fillCloud(out: Float32Array, nx: number, ny: number, cellW: number, cellH: number, drift: number, n: Noise, view?: CloudView): void {
  const cx = view ? view.cx - view.w / 2 / view.zoom : 0, cy = view ? view.cy - view.h / 2 / view.zoom : 0;
  const z = view ? view.zoom : 1;
  for (let j = 0; j < ny; j++) {
    const y = cy + ((j + 0.5) * cellH) / z, uy = y / 230;
    for (let i = 0; i < nx; i++) {
      const ux = (cx + ((i + 0.5) * cellW) / z) / 230;
      const wx = ux + 1.1 * n.noise(ux * 0.45 + drift * 0.06, uy * 0.45);
      const wy = uy + 1.1 * n.noise(ux * 0.45 + 3.1, uy * 0.45 - drift * 0.05);
      out[j * nx + i] = n.fbm(wx + drift * 0.14, wy - drift * 0.035);
    }
  }
}
