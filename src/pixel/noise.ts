/**
 * Seeded, tileable 2D value noise plus a three-octave fbm.
 *
 * Value noise (not Perlin/simplex) because the field is quantised to five grey
 * levels per hexagon anyway: its slightly blobby character reads as cloud, and
 * a lookup plus a bilinear blend is the cheapest thing that does.
 */
export interface Noise {
  noise(x: number, y: number): number;
  fbm(x: number, y: number): number;
}

const SIZE = 64;

export function createNoise(seed = 9): Noise {
  let s = seed;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  const lattice = new Float32Array(SIZE * SIZE);
  for (let i = 0; i < lattice.length; i++) lattice[i] = rnd();

  const noise = (x: number, y: number) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const i0 = ((xi % SIZE) + SIZE) % SIZE, j0 = ((yi % SIZE) + SIZE) % SIZE;
    const i1 = (i0 + 1) % SIZE, j1 = (j0 + 1) % SIZE;
    const a = lattice[j0 * SIZE + i0], b = lattice[j0 * SIZE + i1];
    const c = lattice[j1 * SIZE + i0], d = lattice[j1 * SIZE + i1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  const fbm = (x: number, y: number) =>
    noise(x, y) * 0.55 + noise(x * 2.03 + 5.2, y * 2.03 + 1.3) * 0.3 + noise(x * 4.1 + 9.1, y * 4.1 + 7.7) * 0.15;

  return { noise, fbm };
}

export function smoothstep(a: number, b: number, x: number): number {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
}
