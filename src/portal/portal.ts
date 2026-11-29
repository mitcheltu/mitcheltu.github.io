import { clamp, curl, hexPath, rng, smooth, sprite, sprites, vnoise } from './fx';
import { drawGrowing, GROW, HOLD, makeVines, type Point, type Vines } from './vines';

/**
 * The name as a wall you break (docs/specs/2026-11-27-portal-transition-design.md).
 *
 * A transparent canvas laid over the hero's hexagon field. Only the name's
 * hexagons and a border one cell wide can come loose, a few per click. They pop
 * out toward you like a broken screen, throwing sparks, and the tiles round the
 * hole crack and rattle. Behind the wall is a glowing green depth, seen only
 * through the holes, and gas leaks out of them: hissing, sputtering, with random
 * whooshes and wandering eddies. Once the hole is big enough, hovering it shows
 * a way in (the caller draws that icon); choosing it shatters the rest, vines
 * pour out and cover the screen, and the caller swaps in the world. Clicks never
 * go through on their own, so breaking more of the name is always safe.
 *
 * The grid matches the hero shader exactly: row j sits at y = j·cell·√3/2, odd
 * rows shifted half a cell, pointy-top hexagons. The overlay never redraws the
 * field; it paints over the cells it has broken or cracked.
 */

/** The name as the hero engine knows it: one ink texel per home hexagon (and half-steps between). */
export interface PortalGrid {
  cell: number;
  inkW: number;
  inkH: number;
  base: Float32Array;
}

export type PortalHint = 'none' | 'keep' | 'ready' | 'elsewhere' | 'entering';
export type PortalSpot = 'break' | 'enter' | null;

export interface PortalOptions {
  reducedMotion: boolean;
  /** Shake the field underneath (CSS px). */
  onShake: (dx: number, dy: number) => void;
  onHint: (hint: PortalHint) => void;
  /** How many of the HITS_TO_BREAK hits have landed. */
  onHits?: (hits: number) => void;
  /** The vines cover the screen: swap to the world now. `sources` is where they grew from. */
  onCovered: (origin: { x: number; y: number }, sources: Point[]) => void;
}

export interface Portal {
  resize(w: number, h: number): void;
  setGrid(grid: PortalGrid): void;
  /** A click on the hero at home: breaks a few tiles. Returns true if the wall took it. */
  click(x: number, y: number): boolean;
  /** What is under the pointer: tiles that break, a hole big enough to step into, or nothing. */
  hover(x: number, y: number): PortalSpot;
  /** The middle of the name once it has all broken off (where the way in goes), else null. */
  centre(): { x: number; y: number } | null;
  /** The middle of the hole nearest a point. */
  holeCentre(x: number, y: number): { x: number; y: number } | null;
  /** Go straight through, from a point (default: the middle of the name). */
  enter(x?: number, y?: number): void;
  mend(): void;
  dispose(): void;
}

// ------------------------------------------------------------ the grid (pure)

export const SQRT3_2 = 0.8660254;

export function cellXY(cell: number, i: number, j: number): [number, number] {
  return [(i + (j & 1) * 0.5) * cell, j * cell * SQRT3_2];
}

export function gridSize(w: number, h: number, cell: number) {
  return { cols: Math.ceil(w / cell) + 2, rows: Math.ceil(h / (cell * SQRT3_2)) + 2 };
}

/** Which cells are the name, read from the engine's ink (texel 2i + odd-row offset on row j). */
export function nameCells(g: PortalGrid, cols: number, rows: number): Uint8Array {
  const out = new Uint8Array(cols * rows);
  for (let j = 0; j < rows && j < g.inkH; j++) for (let i = 0; i < cols; i++) {
    const a = 2 * i + (j & 1);
    if (a < g.inkW && g.base[j * g.inkW + a] > 0.5) out[j * cols + i] = 1;
  }
  return out;
}

/** The six neighbours of a cell, in offset coordinates with odd rows shifted right. */
export function neighbours(id: number, cols: number, rows: number): number[] {
  const i = id % cols, j = (id / cols) | 0, out: number[] = [];
  const odd = j & 1;
  const cand: [number, number][] = [[i - 1, j], [i + 1, j], [i - 1 + odd, j - 1], [i + odd, j - 1], [i - 1 + odd, j + 1], [i + odd, j + 1]];
  for (const [a, b] of cand) if (a >= 0 && b >= 0 && a < cols && b < rows) out.push(b * cols + a);
  return out;
}

/** The breakable set: the name plus a border one cell wide. */
export function dilate(mask: Uint8Array, cols: number, rows: number): Uint8Array {
  const out = mask.slice();
  for (let id = 0; id < mask.length; id++) if (mask[id]) for (const n of neighbours(id, cols, rows)) out[n] = 1;
  return out;
}

/**
 * The breakable set: one connected slab of wall holding the name and the space
 * round it, a rounded rectangle about the name's bounds with a slightly uneven
 * edge, so it all comes away as one big hole rather than letter-shaped ones.
 */
export function breakRegion(mask: Uint8Array, cols: number, rows: number, cell: number): Uint8Array {
  const out = dilate(mask, cols, rows);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let id = 0; id < mask.length; id++) if (mask[id]) {
    const [x, y] = cellXY(cell, id % cols, (id / cols) | 0);
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  if (x0 === Infinity) return out;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const a = (x1 - x0) / 2 + Math.max(cell * 3.5, 48), b = (y1 - y0) / 2 + Math.max(cell * 3.4, 46);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const [x, y] = cellXY(cell, i, j), dx = (x - cx) / a, dy = (y - cy) / b;
    // Superellipse (p = 4): squarish, with round corners; the edge wavers a little.
    const ang = Math.atan2(dy, dx), edge = 1 + 0.07 * Math.sin(ang * 5 + 1.3) + 0.04 * Math.sin(ang * 13 + 0.4);
    if (dx ** 4 + dy ** 4 <= edge ** 4) out[j * cols + i] = 1;
  }
  return out;
}

export function cellAt(cell: number, cols: number, rows: number, x: number, y: number): number {
  const j0 = Math.round(y / (cell * SQRT3_2));
  let best = -1, bd = Infinity;
  for (let j = j0 - 1; j <= j0 + 1; j++) {
    if (j < 0 || j >= rows) continue;
    const i0 = Math.round(x / cell - (j & 1) * 0.5);
    for (let i = i0 - 1; i <= i0 + 1; i++) {
      if (i < 0 || i >= cols) continue;
      const [cx, cy] = cellXY(cell, i, j), d = Math.hypot(cx - x, cy - y);
      if (d < bd) { bd = d; best = j * cols + i; }
    }
  }
  return best;
}

/** Hits it takes: the last one breaks the whole name off, and only then is there a way in. */
export const HITS_TO_BREAK = 7;

/** Tiles knocked out per hit before the last, scaled so small cells look the same. */
export function effort(cell: number) {
  const k = Math.pow(14 / cell, 1.5);
  return { min: Math.round(4 * k), extra: Math.round(4 * k), radius: Math.max(42, cell * 3.6) };
}

// ------------------------------------------------------------ the overlay

interface Shard { x: number; y: number; vx: number; vy: number; z: number; vz: number; rot: number; vr: number; flip: number; vf: number; age: number; white: boolean }
interface Gas { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; grow: number; green: boolean; fast: boolean }
interface Spark { x: number; y: number; vx: number; vy: number; age: number; life: number; heat: number }
interface Flash { x: number; y: number; age: number; r: number }
interface RealmBit { x: number; y: number; age: number; life: number; size: number; kind: 'gas' | 'leaf' | 'hex'; rot: number; c: number }
interface Whoosh { t: number; dur: number; x: number; y: number; a: number; big: boolean }

const MAX_GAS = 900, MAX_SPARKS = 700;

export function createPortal(canvas: HTMLCanvasElement, opts: PortalOptions): Portal | null {
  const ctx0 = canvas.getContext('2d');
  if (!ctx0) return null;
  const ctx = ctx0;
  const S = sprites();
  const rnd = rng(1234);
  const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

  let W = 0, H = 0, cell = 14, cols = 0, rows = 0, HR = 8;
  let grid: PortalGrid | null = null;
  let name: Uint8Array = new Uint8Array(0), breakable: Uint8Array = new Uint8Array(0);
  let broken = new Float32Array(0), cracked = new Float32Array(0);
  let holeMask: HTMLCanvasElement | null = null, realmC: HTMLCanvasElement | null = null;
  let greys: HTMLCanvasElement[] = [];
  let need = effort(14);

  let state: 'idle' | 'breaking' | 'vines' | 'covered' = 'idle';
  let brokenCount = 0, breakableCount = 0, hits = 0, t0 = 0, shake = 0, shakeX = 0, shakeY = 0, nextWhoosh = 0, nextCrackle = 0;
  let pending: number[] = [], holes: number[] = [];
  let shards: Shard[] = [], gas: Gas[] = [], sparks: Spark[] = [], flashes: Flash[] = [], realm: RealmBit[] = [];
  let cracks: [number, number][][] = [], whoosh: Whoosh | null = null, vines: Vines | null = null, origin = { x: 0, y: 0 };
  let eddies: { x: number; y: number; s: number; vx: number; vy: number }[] = [];
  let raf = 0, last = 0, clock = 0, hint: PortalHint = 'none', mendTimer = 0;

  const now = () => clock;
  const setHint = (h: PortalHint) => { if (h !== hint) { hint = h; opts.onHint(h); } };
  const xy = (id: number) => cellXY(cell, id % cols, (id / cols) | 0);

  function rebuild() {
    if (!W || !H) return;
    ({ cols, rows } = gridSize(W, H, cell));
    HR = cell * 0.5774;
    need = effort(cell);
    name = grid && grid.cell === cell ? nameCells(grid, cols, rows) : new Uint8Array(cols * rows);
    breakable = breakRegion(name, cols, rows, cell);
    breakableCount = breakable.reduce((n, b) => n + b, 0);
    holeMask = sprite(W * DPR, H * DPR, () => {});
    greys = [];
    for (let i = 0; i <= 32; i++) {
      const v = Math.round(18 + (i / 32) * 237), s = Math.ceil(cell * DPR) + 2;
      greys.push(sprite(s, s, (g) => { g.scale(DPR, DPR); g.fillStyle = `rgb(${v},${v},${v})`; hexPath(g, s / DPR / 2, s / DPR / 2, cell * 0.52); g.fill(); }));
    }
    reset();
  }

  function reset() {
    broken = new Float32Array(cols * rows).fill(Infinity);
    cracked = new Float32Array(cols * rows).fill(Infinity);
    holeMask?.getContext('2d')?.clearRect(0, 0, holeMask.width, holeMask.height);
    state = 'idle'; brokenCount = 0; hits = 0; pending = []; holes = [];
    opts.onHits?.(0);
    shards = []; gas = []; sparks = []; flashes = []; realm = []; cracks = []; whoosh = null; vines = null; shake = 0;
    eddies = Array.from({ length: 3 }, () => ({ x: W * (0.3 + rnd() * 0.4), y: H * (0.3 + rnd() * 0.4), s: (rnd() < 0.5 ? -1 : 1) * (40 + rnd() * 50), vx: 0, vy: 0 }));
    opts.onShake(0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHint('none');
  }

  // ---------------------------------------------------------- breaking

  function emitSparks(x: number, y: number, n: number, dir = 0, spread = Math.PI * 2, speed = 1) {
    for (let k = 0; k < n && sparks.length < MAX_SPARKS; k++) {
      const a = dir + (rnd() - 0.5) * spread, sp = (160 + rnd() * 520) * speed;
      sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120 * rnd(), age: 0, life: 0.25 + rnd() * 0.55, heat: 0.6 + rnd() * 0.4 });
    }
  }

  function emitGas(x: number, y: number, a: number, speed: number, fast = false) {
    if (gas.length > MAX_GAS) return;
    gas.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, age: 0, life: 1.2 + rnd() * 2, size: fast ? 4 + rnd() * 5 : 6 + rnd() * 8, grow: 14 + rnd() * 20, green: rnd() < 0.16, fast });
  }

  function breakTile(id: number, at: number, burst: { x: number; y: number }) {
    if (broken[id] !== Infinity) return;
    broken[id] = at;
    brokenCount++;
    pending.push(id);
    const [x, y] = xy(id);
    const g = holeMask?.getContext('2d');
    if (g) { g.setTransform(DPR, 0, 0, DPR, 0, 0); g.fillStyle = '#000'; hexPath(g, x, y, HR * 1.02); g.fill(); }
    const a = Math.atan2(y - burst.y, x - burst.x) + (rnd() - 0.5) * 1.2, sp = 40 + rnd() * 180;
    shards.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120 - rnd() * 120, z: 0, vz: 0.9 + rnd() * 1.4, rot: rnd() * 6, vr: (rnd() - 0.5) * 12, flip: rnd() * 6, vf: 6 + rnd() * 10, age: -(at - now()), white: !!name[id] });
    for (const n of [id, ...neighbours(id, cols, rows)]) if (breakable[n] && broken[n] === Infinity) cracked[n] = Math.min(cracked[n], at);
    for (let k = 0; k < 3; k++) emitGas(x, y, a + Math.PI + (rnd() - 0.5) * 2.4, 160 + rnd() * 140, true);
  }

  function crackLines(x: number, y: number, n: number) {
    for (let k = 0; k < n; k++) {
      let a = rnd() * Math.PI * 2, px = x + Math.cos(a) * cell * 1.5, py = y + Math.sin(a) * cell * 1.5;
      const pts: [number, number][] = [[px, py]], len = cell * (1 + rnd() * 2);
      for (let s = 0; s < len; s += 5) { a += (rnd() - 0.5) * 0.9; px += Math.cos(a) * 5; py += Math.sin(a) * 5; pts.push([px, py]); }
      cracks.push(pts);
    }
  }

  const isHole = (id: number, tn: number) => id >= 0 && id < broken.length && broken[id] <= tn;
  /** The whole name has come away (every tile is out, or on its way out). */
  const whole = () => breakableCount > 0 && brokenCount >= breakableCount;

  /** The last hit: everything left cracks away from the impact outward, in one go. */
  function breakOff(x: number, y: number, tn: number) {
    for (let id = 0; id < breakable.length; id++) {
      if (!breakable[id] || broken[id] !== Infinity) continue;
      const [cx, cy] = xy(id);
      breakTile(id, tn + Math.hypot(cx - x, cy - y) / 1400 + rnd() * 0.06, { x, y });
    }
    whoosh = { t: tn, dur: 0.8, x, y, a: -Math.PI / 2, big: true };
    flashes.push({ x, y, age: 0, r: 200 });
    emitSparks(x, y, 120, -Math.PI / 2, Math.PI * 2, 1.3);
    // The whole name is gone, so the hairline cracks across it go with it.
    cracks = [];
    shake = 14;
  }

  function click(x: number, y: number): boolean {
    if (!grid || state === 'vines' || state === 'covered' || mendTimer) return false;
    const id = cellAt(cell, cols, rows, x, y), tn = now();
    if (id < 0 || whole()) return false;
    if (opts.reducedMotion) {
      if (!breakable[id]) return false;
      origin = { x, y };
      state = 'covered';
      opts.onCovered(origin, sources());
      return true;
    }
    const cand: [number, number][] = [];
    const r = need.radius, j0 = Math.max(0, Math.floor((y - r) / (cell * SQRT3_2))), j1 = Math.min(rows - 1, Math.ceil((y + r) / (cell * SQRT3_2)));
    for (let j = j0; j <= j1; j++) for (let i = Math.max(0, Math.floor((x - r) / cell) - 1); i <= Math.min(cols - 1, Math.ceil((x + r) / cell) + 1); i++) {
      const n = j * cols + i;
      if (!breakable[n] || broken[n] !== Infinity) continue;
      const [cx, cy] = cellXY(cell, i, j), d = Math.hypot(cx - x, cy - y);
      if (d < r) cand.push([d + rnd() * cell, n]);
    }
    shake = Math.max(shake, cand.length ? 7 : 3);
    start();
    if (!cand.length) {
      if (brokenCount) setHint('elsewhere');
      return breakable[id] === 1;
    }
    hits++;
    opts.onHits?.(hits);
    if (state === 'idle') state = 'breaking';
    if (hits >= HITS_TO_BREAK) {
      breakOff(x, y, tn);
      setHint('ready');
      return true;
    }
    cand.sort((a, b) => a[0] - b[0]);
    const n = need.min + ((rnd() * (need.extra + 1)) | 0);
    cand.slice(0, n).forEach(([, c], k) => breakTile(c, tn + k * 0.025, { x, y }));
    crackLines(x, y, 2 + ((rnd() * 2) | 0));
    // The screen shorting out: a white flash and a spray of sparks from the impact.
    flashes.push({ x, y, age: 0, r: 70 + rnd() * 40 });
    emitSparks(x, y, 26 + ((rnd() * 18) | 0), -Math.PI / 2, Math.PI * 2, 1);
    setHint('keep');
    return true;
  }

  function middle(): { x: number; y: number } {
    let sx = 0, sy = 0, n = 0;
    for (let id = 0; id < name.length; id++) if (name[id]) { const [x, y] = xy(id); sx += x; sy += y; n++; }
    return n ? { x: sx / n, y: sy / n } : { x: W / 2, y: H / 2 };
  }

  /** Points all along the name, left to right, for the vines to grow from. */
  function sources(): Point[] {
    const cells: Point[] = [];
    for (let id = 0; id < name.length; id++) if (name[id]) { const [x, y] = xy(id); cells.push({ x, y }); }
    if (!cells.length) return [middle()];
    cells.sort((a, b) => a.x - b.x || a.y - b.y);
    const n = Math.min(cells.length, W < 700 ? 14 : 26), out: Point[] = [];
    for (let k = 0; k < n; k++) out.push(cells[Math.floor(((k + 0.5) / n) * cells.length)]);
    return out;
  }

  function enter(x?: number, y?: number) {
    if (state === 'vines' || state === 'covered') return;
    const o = x === undefined || y === undefined ? middle() : { x, y };
    const src = sources();
    origin = o;
    if (opts.reducedMotion || !W) { state = 'covered'; opts.onCovered(o, src); return; }
    state = 'vines';
    t0 = now();
    // Whatever is left of the name goes first.
    for (let id = 0; id < breakable.length; id++) {
      if (!breakable[id] || broken[id] !== Infinity) continue;
      const [cx, cy] = xy(id), d = Math.hypot(cx - o.x, cy - o.y);
      breakTile(id, t0 + d / 1400 + rnd() * 0.05, o);
    }
    vines = makeVines(W, H, src, DPR);
    // Then the vines break out through the screen: tiles along each main stem,
    // well beyond the name, crack and fall away as the stem reaches them.
    for (let i = 0; i < vines.segs.length; i++) {
      const s = vines.segs[i];
      if (s.depth > 0 || s.T > GROW * 0.75 || i % 2) continue;
      const id = cellAt(cell, cols, rows, s.bx, s.by);
      if (id < 0 || broken[id] !== Infinity) continue;
      breakTile(id, t0 + s.T, { x: s.ax, y: s.ay });
      for (const n of neighbours(id, cols, rows)) if (broken[n] === Infinity && rnd() < 0.35) breakTile(n, t0 + s.T + 0.03, { x: s.ax, y: s.ay });
      if (rnd() < 0.08) emitSparks(s.bx, s.by, 6, Math.atan2(s.by - s.ay, s.bx - s.ax), 1.4, 0.7);
    }
    for (const s of src) flashes.push({ x: s.x, y: s.y, age: 0, r: 60 + rnd() * 40 });
    whoosh = { t: t0, dur: 0.9, x: o.x, y: o.y, a: -Math.PI / 2, big: true };
    emitSparks(o.x, o.y, 120, -Math.PI / 2, Math.PI * 2, 1.4);
    shake = 12;
    setHint('entering');
    start();
  }

  // ---------------------------------------------------------- simulation

  function stepGas(dt: number, tn: number) {
    // Pressure: a restless hiss with sputters, plus a whoosh now and then from one hole.
    if (holes.length) {
      const pressure = 0.55 + 0.45 * vnoise(tn * 2.1, 3.7) + (vnoise(tn * 7.3, 9.1) > 0.78 ? 0.9 : 0);
      if (!whoosh && tn > nextWhoosh && state === 'breaking') {
        const [x, y] = xy(holes[(rnd() * holes.length) | 0]);
        whoosh = { t: tn, dur: 0.25 + rnd() * 0.45, x, y, a: rnd() * Math.PI * 2, big: false };
        nextWhoosh = tn + 0.5 + rnd() * 1.6;
      }
      const rate = Math.min(8, 1 + holes.length * 0.08) * pressure;
      for (let k = 0; k < rate; k++) {
        const [x, y] = xy(holes[(rnd() * holes.length) | 0]);
        emitGas(x + (rnd() - 0.5) * cell * 0.6, y + (rnd() - 0.5) * cell * 0.6, rnd() * Math.PI * 2, 30 + rnd() * 90 * pressure);
      }
    }
    if (whoosh) {
      const k = (tn - whoosh.t) / whoosh.dur;
      if (k > 1) whoosh = null;
      else for (let q = 0; q < (whoosh.big ? 30 : 10); q++) {
        const a = whoosh.a + (rnd() - 0.5) * (whoosh.big ? 3 : 0.6) + Math.sin(tn * 9) * 0.25;
        emitGas(whoosh.x, whoosh.y, a, (whoosh.big ? 500 : 380) * (1 - k * 0.6) + rnd() * 120, true);
      }
    }
    // Eddies wander and spin, so the gas curls into different swirls every time.
    for (const e of eddies) {
      e.vx += (rnd() - 0.5) * 120 * dt; e.vy += (rnd() - 0.5) * 120 * dt; e.vx *= 0.98; e.vy *= 0.98;
      e.x += e.vx * dt; e.y += e.vy * dt;
      if (rnd() < dt * 0.3) e.s = -e.s;
    }
    for (const p of gas) {
      p.age += dt;
      const [cx, cy] = curl(p.x, p.y, tn, 0.006);
      let ax = cx * 900, ay = cy * 900 - 10;
      for (const e of eddies) { const dx = p.x - e.x, dy = p.y - e.y, d2 = dx * dx + dy * dy + 900; ax += (-dy * e.s * 260) / d2; ay += (dx * e.s * 260) / d2; }
      p.vx += ax * dt; p.vy += ay * dt;
      const drag = p.fast ? 0.94 : 0.965;
      p.vx *= drag; p.vy *= drag;
      p.x += p.vx * dt; p.y += p.vy * dt; p.size += p.grow * dt;
    }
    gas = gas.filter((p) => p.age < p.life);
  }

  function stepSparks(dt: number, tn: number) {
    // Now and then the broken edge shorts out again: a crackle of sparks from one hole.
    if (holes.length && state === 'breaking' && tn > nextCrackle) {
      const [x, y] = xy(holes[(rnd() * holes.length) | 0]);
      emitSparks(x, y, 4 + ((rnd() * 8) | 0), rnd() * Math.PI * 2, Math.PI * 1.2, 0.6);
      flashes.push({ x, y, age: 0, r: 22 + rnd() * 20 });
      nextCrackle = tn + 0.15 + rnd() * rnd() * 1.6;
    }
    for (const s of sparks) {
      s.age += dt;
      s.vy += 1300 * dt;
      s.vx *= 0.985; s.vy *= 0.985;
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.y > H - 2 && s.vy > 0) { s.y = H - 2; s.vy *= -0.32; s.vx *= 0.7; }
    }
    sparks = sparks.filter((s) => s.age < s.life);
    for (const f of flashes) f.age += dt;
    flashes = flashes.filter((f) => f.age < 0.16);
  }

  function stepShards(dt: number) {
    for (const s of shards) {
      s.age += dt;
      if (s.age < 0) continue;
      s.vy += 900 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.rot += s.vr * dt; s.flip += s.vf * dt;
    }
    shards = shards.filter((s) => s.age < 1.6 && s.y < H + 120);
  }

  // ---------------------------------------------------------- drawing

  function drawCracked(tn: number) {
    // Cracked tiles rattle in place, a shade darker, over a black gap.
    const rattle = whoosh ? 1.6 : 0.5;
    for (let id = 0; id < cracked.length; id++) {
      if (!(cracked[id] <= tn) || broken[id] <= tn) continue;
      const [x, y] = xy(id);
      ctx.fillStyle = '#0a0a0a';
      hexPath(ctx, x, y, HR * 1.02);
      ctx.fill();
      const g = greys[name[id] ? 26 : 4], s = g.width / DPR;
      ctx.drawImage(g, x + (rnd() - 0.5) * rattle - s / 2, y + (rnd() - 0.5) * rattle - s / 2, s, s);
    }
  }

  function drawRealm(tn: number, dt: number) {
    // The other side, painted into its own layer and cut to the holes: a green
    // depth churning with gas, leaves and loose hexagons, lit from far inside.
    if (!holes.length || !holeMask) return;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const id of holes) { const [x, y] = xy(id); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    x0 = Math.max(0, x0 - 20); y0 = Math.max(0, y0 - 20); x1 = Math.min(W, x1 + 20); y1 = Math.min(H, y1 + 20);
    const w = Math.ceil(x1 - x0), h = Math.ceil(y1 - y0);
    if (w <= 0 || h <= 0) return;
    if (!realmC || realmC.width < w * DPR || realmC.height < h * DPR) realmC = sprite(Math.max(w, 64) * DPR, Math.max(h, 64) * DPR, () => {});
    const g = realmC.getContext('2d');
    if (!g) return;
    g.setTransform(DPR, 0, 0, DPR, -x0 * DPR, -y0 * DPR);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, R = Math.max(80, Math.hypot(w, h) / 2);
    const bg = g.createRadialGradient(cx, cy, 0, cx, cy, R), glow = 0.5 + 0.5 * vnoise(tn * 1.3, 0.5);
    bg.addColorStop(0, `rgb(${120 + glow * 80},${185 + glow * 60},${140 + glow * 50})`);
    bg.addColorStop(0.35, '#2f6b45');
    bg.addColorStop(1, '#0b1c12');
    g.fillStyle = bg;
    g.fillRect(x0, y0, w, h);
    if (realm.length < 140) for (let k = 0; k < 6; k++) {
      realm.push({ x: x0 + rnd() * w, y: y0 + rnd() * h, age: 0, life: 1.5 + rnd() * 2.5, size: 20 + rnd() * 40, kind: rnd() < 0.18 ? 'leaf' : rnd() < 0.3 ? 'hex' : 'gas', rot: rnd() * 6, c: (rnd() * 6) | 0 });
    }
    g.globalCompositeOperation = 'screen';
    for (const p of realm) {
      p.age += dt;
      const [vx, vy] = curl(p.x * 1.6, p.y * 1.6, tn * 1.8, 0.008);
      p.x += vx * 1400 * dt; p.y += vy * 1400 * dt; p.rot += dt * 3;
      if (p.kind !== 'gas') continue;
      g.globalAlpha = 0.28 * Math.sin(Math.PI * clamp(p.age / p.life));
      g.drawImage(p.c === 0 ? S.puffGreen : S.puff, p.x - p.size, p.y - p.size, p.size * 2, p.size * 2);
    }
    g.globalCompositeOperation = 'source-over';
    for (const p of realm) {
      if (p.kind === 'gas') continue;
      const a = Math.sin(Math.PI * clamp(p.age / p.life)), s = p.kind === 'leaf' ? 16 : 9;
      g.globalAlpha = a;
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.rot);
      g.scale(1, Math.cos(p.rot * 1.7));
      g.drawImage(p.kind === 'leaf' ? S.leaves[p.c] : S.tiles[p.c % 5], -s / 2, -s / 2, s, s);
      g.restore();
    }
    realm = realm.filter((p) => p.age < p.life);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'destination-in';
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(holeMask, x0 * DPR, y0 * DPR, w * DPR, h * DPR, 0, 0, w * DPR, h * DPR);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(realmC, 0, 0, w * DPR, h * DPR, (x0 + shakeX) * DPR, (y0 + shakeY) * DPR, w * DPR, h * DPR);
    ctx.restore();
  }

  function drawCracks() {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (const pass of [0, 1]) {
      ctx.beginPath();
      for (const c of cracks) c.forEach(([x, y], k) => (k ? ctx.lineTo(x - pass, y - pass) : ctx.moveTo(x - pass, y - pass)));
      ctx.strokeStyle = pass ? 'rgba(255,255,255,.35)' : '#000';
      ctx.lineWidth = pass ? 0.7 : 2.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawGas() {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (const p of gas) {
      const k = p.age / p.life, a = Math.sin(Math.PI * Math.min(1, k * 1.4)) * (p.fast ? 0.22 : 0.1);
      if (a <= 0.005) continue;
      ctx.globalAlpha = a;
      if (p.fast) {
        const ang = Math.atan2(p.vy, p.vx), len = Math.min(90, 10 + Math.hypot(p.vx, p.vy) * 0.12), c = Math.cos(ang) * DPR, s = Math.sin(ang) * DPR;
        ctx.setTransform(c, s, -s, c, p.x * DPR, p.y * DPR);
        ctx.drawImage(S.streak, -len / 2, -p.size * 0.6, len, p.size * 1.2);
      } else {
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
        ctx.drawImage(p.green ? S.puffGreen : S.puff, p.x - p.size, p.y - p.size, p.size * 2, p.size * 2);
      }
    }
    ctx.restore();
  }

  function drawSparks() {
    ctx.save();
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    for (const f of flashes) {
      const k = f.age / 0.16, r = f.r * (0.6 + k * 0.6);
      ctx.globalAlpha = (1 - k) * (1 - k) * 0.85;
      ctx.drawImage(S.glow, f.x - r, f.y - r, r * 2, r * 2);
    }
    // Streaks, bucketed by how hot they still are: white, then yellow, then orange.
    const buckets: Spark[][] = [[], [], []];
    for (const s of sparks) { const k = s.age / s.life; buckets[k < 0.3 * s.heat ? 0 : k < 0.65 ? 1 : 2].push(s); }
    const colours = ['rgba(255,255,250,.95)', 'rgba(255,226,140,.85)', 'rgba(255,150,60,.65)'];
    ctx.lineCap = 'round';
    buckets.forEach((list, b) => {
      if (!list.length) return;
      ctx.globalAlpha = 1;
      ctx.strokeStyle = colours[b];
      ctx.lineWidth = [1.8, 1.3, 0.9][b];
      ctx.beginPath();
      for (const s of list) { ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx * 0.022, s.y - s.vy * 0.022); }
      ctx.stroke();
    });
    for (const s of buckets[0]) { const r = 5 * (1 - s.age / s.life); ctx.globalAlpha = 0.8; ctx.drawImage(S.glow, s.x - r, s.y - r, r * 2, r * 2); }
    ctx.restore();
  }

  function drawShards() {
    // Coming out of the screen: they grow as they fall toward you, and tumble.
    for (const s of shards) {
      if (s.age < 0) continue;
      const sc = 1 + s.z * 1.7, a = 1 - smooth(1.1, 1.6, s.age), c = Math.cos(s.rot) * DPR * sc, sn = Math.sin(s.rot) * DPR * sc, fl = Math.cos(s.flip);
      const face = s.white ? greys[fl > 0 ? 32 : 18] : greys[fl > 0 ? 10 : 4], size = face.width / DPR;
      ctx.globalAlpha = a;
      ctx.setTransform(c * fl, sn * fl, -sn, c, (s.x + shakeX) * DPR, (s.y + shakeY) * DPR);
      ctx.drawImage(face, -size / 2, -size / 2, size, size);
    }
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.globalAlpha = 1;
  }

  // ---------------------------------------------------------- frame loop

  const alive = () => state !== 'idle' || shards.length > 0 || sparks.length > 0 || flashes.length > 0 || gas.length > 0;

  function frame(ts: number) {
    raf = 0;
    const dt = last ? Math.min(0.05, Math.max(0, (ts - last) / 1000)) : 1 / 60;
    last = ts;
    clock += dt;
    const tn = clock;
    if (pending.length) {
      const still: number[] = [];
      for (const id of pending) (broken[id] <= tn ? holes : still).push(id);
      pending = still;
    }
    shake *= Math.exp(-dt * 10);
    shakeX = shake * Math.sin(tn * 73);
    shakeY = shake * Math.cos(tn * 61);
    opts.onShake(shake > 0.05 ? shakeX : 0, shake > 0.05 ? shakeY : 0);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.save();
    ctx.translate(shakeX, shakeY);
    drawCracked(tn);
    ctx.restore();
    drawRealm(tn, dt);
    ctx.save();
    ctx.translate(shakeX, shakeY);
    drawCracks();
    ctx.restore();
    stepGas(dt, tn);
    drawGas();
    stepShards(dt);
    drawShards();
    stepSparks(dt, tn);
    drawSparks();

    if (vines && (state === 'vines' || state === 'covered')) {
      const gt = tn - t0;
      drawGrowing(ctx, vines, state === 'covered' ? Infinity : gt);
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      if (state === 'vines' && gt > GROW + HOLD + 0.35) {
        state = 'covered';
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        drawGrowing(ctx, vines, Infinity);
        opts.onShake(0, 0);
        opts.onCovered(origin, vines.sources);
        return; // leave the covered frame on screen
      }
    }
    if (alive() && state !== 'covered') raf = requestAnimationFrame(frame);
    else if (!alive()) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); }
  }

  function start() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }

  return {
    resize(w, h) {
      if (w < 1 || h < 1 || state === 'vines' || state === 'covered') return;
      W = w; H = h;
      canvas.width = Math.round(w * DPR);
      canvas.height = Math.round(h * DPR);
      rebuild();
    },
    setGrid(g) {
      if (state === 'vines' || state === 'covered') return;
      grid = g;
      cell = g.cell;
      rebuild();
    },
    click,
    hover(x, y): PortalSpot {
      if (!grid || state === 'vines' || state === 'covered' || mendTimer) return null;
      const id = cellAt(cell, cols, rows, x, y), tn = now();
      if (id < 0) return null;
      if (whole()) return isHole(id, tn) ? 'enter' : null;
      return breakable[id] === 1 && broken[id] === Infinity ? 'break' : null;
    },
    centre() {
      return grid && whole() ? middle() : null;
    },
    holeCentre(x, y) {
      if (!grid) return null;
      const tn = now(), r = cell * 4;
      let sx = 0, sy = 0, n = 0;
      for (let id = 0; id < broken.length; id++) {
        if (!isHole(id, tn)) continue;
        const [cx, cy] = xy(id);
        if (Math.hypot(cx - x, cy - y) > r) continue;
        sx += cx; sy += cy; n++;
      }
      return n ? { x: sx / n, y: sy / n } : null;
    },
    enter,
    mend() {
      if (state !== 'breaking' || mendTimer) return;
      // Fade the damage away, then put the wall back.
      canvas.style.transition = 'opacity .45s ease';
      canvas.style.opacity = '0';
      mendTimer = window.setTimeout(() => {
        mendTimer = 0;
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        reset();
        canvas.style.opacity = '';
        canvas.style.transition = '';
      }, 460);
    },
    dispose() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (mendTimer) window.clearTimeout(mendTimer);
      opts.onShake(0, 0);
    },
  };
}
