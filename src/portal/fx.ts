/**
 * Small drawing helpers shared by the portal (home page) and the vine reveal
 * (world page): seeded randomness, value noise and its curl, hexagon paths,
 * and the sprites both pages draw with. Sprites are made on first use, never
 * at import, so nothing here touches a canvas during server rendering or tests.
 */

export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const easeOutBack = (t: number) => { t = clamp(t); const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

/** Mulberry32: small, fast, and the same sequence on every machine. */
export function rng(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PERM = (() => {
  const r = rng(7), p = [...Array(256).keys()], out = new Uint8Array(512);
  for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) out[i] = p[i & 255];
  return out;
})();

/** Smooth value noise in 0..1. */
export function vnoise(x: number, y: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const h = (a: number, b: number) => PERM[(PERM[a & 255] + b) & 511] / 255;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Curl of a drifting noise field: a swirling wind with no sources or sinks. */
export function curl(x: number, y: number, t: number, scale: number): [number, number] {
  const e = 0.5;
  const f = (a: number, b: number) => vnoise(a * scale + t * 0.35, b * scale - t * 0.21) + 0.5 * vnoise(a * scale * 2.3 - t * 0.6, b * scale * 2.3 + t * 0.4);
  return [(f(x, y + e) - f(x, y - e)) / (2 * e * scale), -(f(x + e, y) - f(x - e, y)) / (2 * e * scale)];
}

/** A pointy-top hexagon (the same orientation as the hero's cells). */
export function hexPath(c: CanvasRenderingContext2D, x: number, y: number, r: number, rot = 0): void {
  c.beginPath();
  for (let k = 0; k < 6; k++) { const a = rot + Math.PI / 6 + (k * Math.PI) / 3; c.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)); }
  c.closePath();
}

export function sprite(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const o = document.createElement('canvas');
  o.width = Math.max(1, Math.ceil(w));
  o.height = Math.max(1, Math.ceil(h));
  const g = o.getContext('2d');
  if (g) draw(g);
  return o;
}

const LEAF_COLOURS: [string, string][] = [
  ['#173b22', '#2e6a3a'], ['#1f4d2b', '#4e8f4a'], ['#2b5e33', '#6fae5a'],
  ['#123020', '#2f6b3a'], ['#3b6e35', '#8cc276'], ['#0f2a1a', '#1f5530'],
];

function leafShape(g: CanvasRenderingContext2D, len: number, dark: string, light: string) {
  const w = len * 0.42, gr = g.createLinearGradient(0, len * 0.5, 0, -len * 0.5);
  gr.addColorStop(0, dark);
  gr.addColorStop(1, light);
  g.fillStyle = gr;
  g.beginPath();
  g.moveTo(0, len * 0.5);
  g.bezierCurveTo(w, len * 0.25, w * 0.9, -len * 0.25, 0, -len * 0.5);
  g.bezierCurveTo(-w * 0.9, -len * 0.25, -w, len * 0.25, 0, len * 0.5);
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,.35)';
  g.lineWidth = Math.max(0.8, len * 0.035);
  g.beginPath();
  g.moveTo(0, len * 0.5);
  g.lineTo(0, -len * 0.42);
  g.stroke();
}

export interface Sprites {
  leaves: HTMLCanvasElement[];
  tiles: HTMLCanvasElement[];
  puff: HTMLCanvasElement;
  puffGreen: HTMLCanvasElement;
  streak: HTMLCanvasElement;
  glow: HTMLCanvasElement;
}

let cached: Sprites | null = null;

export function sprites(): Sprites {
  if (cached) return cached;
  const radial = (stops: [number, string][]) => sprite(128, 128, (g) => {
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [o, c] of stops) gr.addColorStop(o, c);
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
  });
  cached = {
    leaves: LEAF_COLOURS.map(([d, l]) => sprite(64, 64, (g) => {
      g.translate(32, 32);
      leafShape(g, 60, d, l);
      g.strokeStyle = 'rgba(255,255,255,.12)';
      g.lineWidth = 1;
      for (let k = -2; k <= 2; k++) {
        if (!k) continue;
        g.beginPath();
        g.moveTo(0, k * 8); g.lineTo(Math.sign(k) * 12, k * 8 - 9);
        g.moveTo(0, k * 8); g.lineTo(-Math.sign(k) * 12, k * 8 - 9);
        g.stroke();
      }
    })),
    tiles: ['#f4f4f4', '#cfcfcf', '#9a9a9a', '#5e5e5e', '#2a2a2a'].map((c) => sprite(32, 32, (g) => { g.fillStyle = c; hexPath(g, 16, 16, 15); g.fill(); })),
    puff: radial([[0, 'rgba(230,236,232,1)'], [0.45, 'rgba(195,205,198,.42)'], [1, 'rgba(160,170,165,0)']]),
    puffGreen: radial([[0, 'rgba(160,225,165,1)'], [0.45, 'rgba(95,170,110,.42)'], [1, 'rgba(60,120,70,0)']]),
    streak: sprite(128, 32, (g) => {
      const gr = g.createRadialGradient(64, 16, 0, 64, 16, 64);
      gr.addColorStop(0, 'rgba(240,245,242,.9)');
      gr.addColorStop(1, 'rgba(240,245,242,0)');
      g.fillStyle = gr;
      g.scale(1, 0.25);
      g.fillRect(0, 0, 128, 128);
    }),
    // Sparks: a hot white core with a warm halo.
    glow: radial([[0, 'rgba(255,255,255,1)'], [0.18, 'rgba(255,244,200,.9)'], [0.45, 'rgba(255,190,90,.28)'], [1, 'rgba(255,140,40,0)']]),
  };
  return cached;
}
