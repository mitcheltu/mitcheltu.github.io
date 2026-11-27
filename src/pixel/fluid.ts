/**
 * A deliberately small "stable fluids" solver (Stam 1999) on a coarse grid.
 *
 * The cloud is a dye field advected by the velocity field, and relaxed back
 * toward a slowly drifting base pattern so that anything the cursor or the fan
 * pushes away eventually re-forms. Velocity is advected, projected to stay
 * divergence-free (which is what makes stirring curl into eddies rather than
 * just smear), and damped so the air settles.
 *
 * Grid units throughout: positions in cells, velocities in cells per second.
 * The grid is ~96 cells wide — measured at ~2–4 ms a frame on an integrated
 * GPU laptop at any resolution, because the renderer samples it as a texture.
 */
export interface Fluid {
  nx: number;
  ny: number;
  u: Float32Array;
  v: Float32Array;
  dye: Float32Array;
  /** The pattern dye relaxes toward; the caller refreshes it. */
  base: Float32Array;
  u0: Float32Array;
  v0: Float32Array;
  d0: Float32Array;
  p: Float32Array;
  div: Float32Array;
}

export interface StepOptions {
  /** Fraction per second that dye returns to base. */
  relax: number;
  /** Exponential velocity decay rate per second. */
  damping: number;
  /** Jacobi iterations for the pressure solve. */
  iterations?: number;
}

export function createFluid(nx: number, ny: number): Fluid {
  const n = nx * ny, F = () => new Float32Array(n);
  return { nx, ny, u: F(), v: F(), dye: F(), base: F(), u0: F(), v0: F(), d0: F(), p: F(), div: F() };
}

function sample(a: Float32Array, nx: number, ny: number, x: number, y: number): number {
  x = Math.max(0, Math.min(nx - 1.001, x));
  y = Math.max(0, Math.min(ny - 1.001, y));
  const i = x | 0, j = y | 0, fx = x - i, fy = y - j, k = j * nx + i;
  return a[k] * (1 - fx) * (1 - fy) + a[k + 1] * fx * (1 - fy) + a[k + nx] * (1 - fx) * fy + a[k + nx + 1] * fx * fy;
}

/**
 * Blend velocity toward (vx, vy) inside a gaussian of `radius` cells around
 * (x, y). Blending rather than adding is what makes the cursor feel like it is
 * dragging air with it instead of firing impulses.
 */
export function stir(f: Fluid, x: number, y: number, vx: number, vy: number, radius: number, amount: number): void {
  const { nx, ny, u, v } = f;
  const r2 = radius * radius, reach = Math.ceil(radius * 2.2);
  const i0 = Math.max(0, Math.floor(x - reach)), i1 = Math.min(nx - 1, Math.ceil(x + reach));
  const j0 = Math.max(0, Math.floor(y - reach)), j1 = Math.min(ny - 1, Math.ceil(y + reach));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const dx = i - x, dy = j - y, w = Math.exp(-(dx * dx + dy * dy) / r2) * amount;
    if (w < 0.002) continue;
    const k = j * nx + i;
    u[k] += (vx - u[k]) * w;
    v[k] += (vy - v[k]) * w;
  }
}

/** Add an acceleration (cells/s²) to one cell, for distributed forces like the fan. */
export function push(f: Fluid, i: number, j: number, ax: number, ay: number, dt: number): void {
  const k = j * f.nx + i;
  f.u[k] += ax * dt;
  f.v[k] += ay * dt;
}

function project(f: Fluid, iterations: number): void {
  const { nx, ny, u, v, p, div } = f;
  for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const k = j * nx + i;
    div[k] = -0.5 * (u[k + 1] - u[k - 1] + v[k + nx] - v[k - nx]);
    p[k] = 0;
  }
  for (let it = 0; it < iterations; it++) {
    for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const k = j * nx + i;
      p[k] = (div[k] + p[k - 1] + p[k + 1] + p[k - nx] + p[k + nx]) * 0.25;
    }
  }
  for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const k = j * nx + i;
    u[k] -= 0.5 * (p[k + 1] - p[k - 1]);
    v[k] -= 0.5 * (p[k + nx] - p[k - nx]);
  }
}

export function stepFluid(f: Fluid, dt: number, opts: StepOptions): void {
  const { nx, ny, u, v, u0, v0, dye, d0, base } = f;
  const iterations = opts.iterations ?? 14;

  u0.set(u); v0.set(v);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = i - dt * u0[k], y = j - dt * v0[k];
    u[k] = sample(u0, nx, ny, x, y);
    v[k] = sample(v0, nx, ny, x, y);
  }
  if (iterations > 0) project(f, iterations);

  const keep = Math.exp(-dt * opts.damping);
  for (let k = 0; k < u.length; k++) { u[k] *= keep; v[k] *= keep; }

  d0.set(dye);
  const back = Math.min(1, dt * opts.relax);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i;
    const d = sample(d0, nx, ny, i - dt * u[k], j - dt * v[k]);
    dye[k] = d + (base[k] - d) * back;
  }
}

/**
 * Move the grid's contents when the camera moves, so the cloud on screen
 * travels with the map instead of smearing behind it. Cell i takes what was at
 * old cell `ax + (i + 0.5) * r - 0.5` (likewise for j), where r is the ratio
 * of old to new zoom. Anything that scrolls in from outside starts at rest on
 * the base pattern.
 */
export function remap(f: Fluid, ax: number, ay: number, r: number): void {
  const { nx, ny, u, v, dye, u0, v0, d0, base } = f;
  u0.set(u); v0.set(v); d0.set(dye);
  const inv = 1 / r;
  for (let j = 0; j < ny; j++) {
    const y = ay + (j + 0.5) * r - 0.5;
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i, x = ax + (i + 0.5) * r - 0.5;
      if (x < 0 || y < 0 || x > nx - 1 || y > ny - 1) { u[k] = 0; v[k] = 0; dye[k] = base[k]; continue; }
      u[k] = sample(u0, nx, ny, x, y) * inv;
      v[k] = sample(v0, nx, ny, x, y) * inv;
      dye[k] = sample(d0, nx, ny, x, y);
    }
  }
}

export function maxDivergence(f: Fluid): number {
  const { nx, ny, u, v } = f;
  let m = 0;
  for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const k = j * nx + i;
    m = Math.max(m, Math.abs(0.5 * (u[k + 1] - u[k - 1] + v[k + nx] - v[k - nx])));
  }
  return m;
}
