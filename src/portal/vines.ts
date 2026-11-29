import { easeOutBack, rng, sprite, sprites } from './fx';

/**
 * Vines that burst out of the broken name, from all along it, until leaves
 * carpet the screen; then, on the world page, they ungrow back into the same
 * shape to reveal what is behind.
 *
 * Grown, not drawn: stems taper, wander on smooth noise rather than jitter,
 * fork, and end in curling tendrils; leaves come in alternating pairs that
 * grow with the stem; the carpet that finally covers the screen arrives in an
 * uneven front, nearest the name first.
 *
 * The layout is seeded, so the home page (which grows them) and the world page
 * (which ungrows them after the route change) build the same vines from the
 * same sources and screen size. Finished growth is painted once into a cached
 * layer; each frame only draws what is still moving.
 */

export const GROW = 1.9; // seconds until the screen is covered
export const HOLD = 0.35; // seconds fully covered before the swap
export const UNGROW = 1.6; // seconds to clear again

export interface Point { x: number; y: number }
interface Seg { ax: number; ay: number; bx: number; by: number; w: number; T: number; depth: number }
interface Leaf { x: number; y: number; rot: number; size: number; c: number; T: number; d: number }

export interface Vines {
  sources: Point[];
  w: number;
  h: number;
  dpr: number;
  maxD: number;
  segs: Seg[];
  leaves: Leaf[];
  baked: HTMLCanvasElement;
  si: number;
  li: number;
}

/** Distance to the nearest source. */
function nearest(sources: Point[], x: number, y: number): number {
  let d = Infinity;
  for (const s of sources) d = Math.min(d, Math.hypot(x - s.x, y - s.y));
  return d;
}

/** Plan the vines: pure. */
export function planVines(w: number, h: number, sources: Point[], seed = 91) {
  const r = rng(seed);
  const src = sources.length ? sources : [{ x: w / 2, y: h / 2 }];
  const cx = src.reduce((a, s) => a + s.x, 0) / src.length, cy = src.reduce((a, s) => a + s.y, 0) / src.length;
  let maxD = 0;
  for (const [px, py] of [[0, 0], [w, 0], [0, h], [w, h], [w / 2, 0], [w / 2, h], [0, h / 2], [w, h / 2]]) maxD = Math.max(maxD, nearest(src, px, py));
  const speed = (maxD + 160) / (GROW * 0.85);
  const segs: Seg[] = [], leaves: Leaf[] = [];

  const grow = (sx: number, sy: number, ang: number, len: number, w0: number, s0: number, depth: number) => {
    let px = sx, py = sy, a = ang, s = 0, lastLeaf = 0;
    // Smooth wandering: two slow sines with their own phases, plus a gentle bias to curl.
    const f1 = 0.008 + r() * 0.01, f2 = 0.021 + r() * 0.02, p1 = r() * 6.28, p2 = r() * 6.28;
    const curl = (r() < 0.5 ? -1 : 1) * (0.0015 + r() * 0.003);
    const step = 7;
    while (s < len) {
      const nx = px + Math.cos(a) * step, ny = py + Math.sin(a) * step;
      const taper = Math.pow(1 - s / len, 0.8);
      const sw = 1.2 + w0 * taper, T = 0.25 + (s0 + s) / speed + (depth ? 0.05 : 0);
      segs.push({ ax: px, ay: py, bx: nx, by: ny, w: sw, T, depth });
      a += Math.sin(s * f1 + p1) * 0.045 + Math.sin(s * f2 + p2) * 0.03 + curl * step;
      px = nx; py = ny; s += step;
      // Leaves in alternating pairs, bigger on thicker stem.
      if (s - lastLeaf > 18 + r() * 16) {
        lastLeaf = s;
        for (const side of [1, -1]) {
          if (r() < 0.25) continue;
          leaves.push({ x: px, y: py, rot: a + side * (1.0 + r() * 0.5), size: 10 + sw * 1.6 + r() * 9, c: (r() * 6) | 0, T: T + 0.04 + r() * 0.05, d: nearest(src, px, py) });
        }
      }
      if (depth < 2 && s > 30 && r() < (depth ? 0.012 : 0.02)) {
        grow(px, py, a + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.7), len * (0.25 + r() * 0.3) * (1 - s / len), w0 * 0.5, s0 + s, depth + 1);
      }
    }
    // A tendril to finish: a tightening spiral.
    if (w0 < 9) {
      let k = 0.05 + r() * 0.05;
      const dir = r() < 0.5 ? -1 : 1;
      for (let i = 0; i < 16; i++, k *= 1.13) {
        const nx = px + Math.cos(a) * 4, ny = py + Math.sin(a) * 4;
        segs.push({ ax: px, ay: py, bx: nx, by: ny, w: 1.1, T: 0.25 + (s0 + len + i * 4) / speed, depth: 3 });
        a += dir * k * 4 * 0.25;
        px = nx; py = ny;
      }
    }
  };

  // Stems from all along the name, heading outward from its middle, some
  // climbing, some trailing; more of them on a big screen.
  const n = Math.min(src.length * 2, w < 700 ? 16 : 30);
  for (let k = 0; k < n; k++) {
    const s = src[(k * 7 + ((r() * src.length) | 0)) % src.length];
    const out = Math.atan2(s.y - cy, s.x - cx);
    const a = out + (r() - 0.5) * 2.2;
    grow(s.x + (r() - 0.5) * 6, s.y + (r() - 0.5) * 6, a, maxD * (0.7 + r() * 0.6), 9 + r() * 7, r() * 30, 0);
  }

  // The carpet: leaves on a jittered grid, arriving in an uneven front from the name outward.
  const gap = 30;
  for (let gy = -gap; gy < h + gap; gy += gap) for (let gx = -gap; gx < w + gap; gx += gap) {
    const lx = gx + (r() - 0.5) * gap * 1.1, ly = gy + (r() - 0.5) * gap * 1.1, d = nearest(src, lx, ly);
    const wobble = Math.sin(lx * 0.013 + ly * 0.007) * 0.12 + r() * 0.16;
    leaves.push({ x: lx, y: ly, rot: r() * 6.28, size: 50 + r() * 46, c: (r() * 6) | 0, T: 0.3 + d / speed + 0.1 + wobble, d });
  }
  leaves.sort((a, b) => a.T - b.T);
  segs.sort((a, b) => a.T - b.T);
  return { segs, leaves, maxD };
}

export function makeVines(w: number, h: number, sources: Point[], dpr: number): Vines {
  const plan = planVines(w, h, sources);
  return { ...plan, sources: sources.length ? sources : [{ x: w / 2, y: h / 2 }], w, h, dpr, baked: sprite(w * dpr, h * dpr, () => {}), si: 0, li: 0 };
}

/** Where the main stems have reached by `gt`: the tips, for breaking through the screen as they pass. */
export function stemTips(v: Pick<Vines, 'segs'>, from: number, to: number): Seg[] {
  return v.segs.filter((s) => s.depth === 0 && s.T > from && s.T <= to);
}

function leafAt(g: CanvasRenderingContext2D, v: Vines, l: Leaf, size: number, dy = 0, spin = 0) {
  const c = Math.cos(l.rot + spin) * v.dpr, s = Math.sin(l.rot + spin) * v.dpr;
  g.setTransform(c, s, -s, c, l.x * v.dpr, (l.y + dy) * v.dpr);
  g.drawImage(sprites().leaves[l.c], -size / 2, -size / 2, size, size);
}

const STEM = ['#0e2417', '#173a22', '#21492b', '#2c5a33'];

/** Paint everything that has finished growing by `gt` into the cache layer. */
function bake(v: Vines, gt: number) {
  const g = v.baked.getContext('2d');
  if (!g) return;
  g.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const fresh: Seg[] = [];
  while (v.si < v.segs.length && v.segs[v.si].T <= gt) fresh.push(v.segs[v.si++]);
  // Dark body, then a lighter line along one side for roundness.
  for (const pass of [0, 1]) {
    const buckets = new Map<string, Seg[]>();
    for (const s of fresh) {
      if (pass && s.w < 3) continue;
      const k = `${Math.round(s.w * 2) / 2}|${Math.min(3, s.depth)}`;
      const list = buckets.get(k);
      if (list) list.push(s); else buckets.set(k, [s]);
    }
    for (const [k, list] of buckets) {
      const [wb, depth] = k.split('|').map(Number);
      g.strokeStyle = pass ? 'rgba(140,196,110,.45)' : STEM[depth];
      g.lineWidth = pass ? wb * 0.3 : wb;
      g.beginPath();
      for (const s of list) { const o = pass ? wb * 0.22 : 0; g.moveTo(s.ax - o, s.ay - o); g.lineTo(s.bx - o, s.by - o); }
      g.stroke();
    }
  }
  while (v.li < v.leaves.length && v.leaves[v.li].T + 0.28 <= gt) { const l = v.leaves[v.li++]; leafAt(g, v, l, l.size); }
  shade(g, v, gt);
}

export const SHADE = '#173b22';

/**
 * Deep shade under the leaves, so no gap between them ever shows the page:
 * it spreads from the name a little behind the carpet's front (its edge stays
 * hidden under fresh leaves) and fills the whole screen once grown. Painted
 * behind what is already there.
 */
function shade(g: CanvasRenderingContext2D, v: Vines, gt: number) {
  const speed = (v.maxD + 160) / (GROW * 0.85);
  const r = (gt - 0.8) * speed;
  if (r <= 0) return;
  g.save();
  g.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
  g.globalCompositeOperation = 'destination-over';
  g.fillStyle = SHADE;
  g.beginPath();
  if (gt >= GROW || r >= v.maxD) g.rect(0, 0, v.w, v.h);
  else for (const s of v.sources) { g.moveTo(s.x + r, s.y); g.arc(s.x, s.y, r, 0, Math.PI * 2); }
  g.fill();
  g.restore();
}

/** Growing: `gt` seconds since the vines started. */
export function drawGrowing(ctx: CanvasRenderingContext2D, v: Vines, gt: number): void {
  bake(v, gt);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(v.baked, 0, 0);
  // Growing tips: the newest bit of each stem, drawn live so it swells as it goes.
  ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
  ctx.lineCap = 'round';
  ctx.strokeStyle = STEM[1];
  for (let j = v.si; j < v.segs.length && v.segs[j].T <= gt + 0.06; j++) {
    const s = v.segs[j], k = Math.max(0, 1 - (s.T - gt) / 0.06);
    ctx.lineWidth = s.w * k;
    ctx.beginPath();
    ctx.moveTo(s.ax, s.ay);
    ctx.lineTo(s.ax + (s.bx - s.ax) * k, s.ay + (s.by - s.ay) * k);
    ctx.stroke();
  }
  for (let j = v.li; j < v.leaves.length && v.leaves[j].T <= gt; j++) {
    const l = v.leaves[j];
    leafAt(ctx, v, l, l.size * easeOutBack((gt - l.T) / 0.28));
  }
  ctx.restore();
}

/** Ungrowing: `ut` seconds since the reveal started. Returns true once clear. */
export function drawUngrowing(ctx: CanvasRenderingContext2D, v: Vines, ut: number): boolean {
  bake(v, Infinity);
  const lag = UNGROW - 0.45, front = Math.max(0, (ut / lag) * v.maxD), d = v.dpr;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(v.baked, 0, 0);
  // Open from the name's shape outward: cut a widening circle round every source.
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  for (const s of v.sources) { ctx.moveTo(s.x * d + front * d, s.y * d); ctx.arc(s.x * d, s.y * d, front * d, 0, Math.PI * 2); }
  ctx.fill();
  ctx.restore();
  ctx.save();
  // Leaves at the front let go and fall away as it passes them.
  for (const l of v.leaves) {
    const f = (ut - (l.d / v.maxD) * lag) / 0.45;
    if (f <= 0 || f >= 1) continue;
    ctx.globalAlpha = 1 - f;
    leafAt(ctx, v, l, l.size * (1 - f * 0.6), 140 * f * f, f * 1.6);
  }
  ctx.restore();
  return ut > UNGROW + 0.1;
}

/** What the home page leaves for the world page, so it can ungrow the same vines. */
export interface PortalHandoff {
  x: number;
  y: number;
  w: number;
  h: number;
  at: number;
  /** Where the vines grew from, as fractions of the screen. */
  sources?: [number, number][];
}
export const HANDOFF_KEY = 'portal-handoff';
