/**
 * The fan icon, built from the same pointy-top hexagons as the field.
 *
 * Every hexagon in a disc is classified as cage, hub, blade or body. Blades
 * are pre-rendered at a few rotations (frames); spinning steps between frames
 * like a pixel display rather than rotating smoothly. Each class in each frame
 * is one SVG path, so the whole fan is a handful of DOM nodes.
 */
export interface HexFanSprite {
  /** Hexagons that never change. */
  cage: string;
  hub: string;
  /** Body hexagons per frame (everything in the disc that is not a blade). */
  body: string[];
  /** Blade hexagons per frame. */
  blades: string[];
  radius: number;
}

function hexPath(x: number, y: number, R: number): string {
  // Pointy-top: vertices at -90°, -30°, 30°, 90°, 150°, 210°.
  let d = '';
  for (let k = 0; k < 6; k++) {
    const a = (Math.PI / 3) * k - Math.PI / 2;
    d += `${k ? 'L' : 'M'}${(x + R * Math.cos(a)).toFixed(2)} ${(y + R * Math.sin(a)).toFixed(2)}`;
  }
  return `${d}Z`;
}

export function hexFanSprite(frames = 6, cell = 5.2, radius = 30): HexFanSprite {
  const R = (cell / Math.sqrt(3)) * 0.86; // circumradius, with the field's gap
  const rowH = cell * 0.8660254;
  const centres: { x: number; y: number; r: number; a: number }[] = [];
  const rows = Math.ceil(radius / rowH) + 1;
  for (let j = -rows; j <= rows; j++) {
    const off = (j & 1) * cell * 0.5;
    for (let i = -rows - 1; i <= rows + 1; i++) {
      const x = i * cell + off, y = j * rowH, r = Math.hypot(x, y);
      if (r <= radius) centres.push({ x, y, r, a: Math.atan2(y, x) });
    }
  }
  let cage = '', hub = '';
  const body: string[] = Array(frames).fill(''), blades: string[] = Array(frames).fill('');
  const sector = (Math.PI * 2) / 3;
  for (const c of centres) {
    const path = hexPath(c.x, c.y, R);
    if (c.r > radius - cell * 0.95) { cage += path; continue; }
    if (c.r < cell * 0.75) { hub += path; continue; }
    for (let f = 0; f < frames; f++) {
      // Three swept blades; each frame turns them by 1/frames of the 120° repeat.
      const phase = (sector / frames) * f;
      const swept = c.a - phase - (c.r / radius) * 0.75;
      const local = ((swept % sector) + sector) % sector;
      const isBlade = c.r < radius - cell * 1.7 && local < sector * 0.42;
      if (isBlade) blades[f] += path;
      else body[f] += path;
    }
  }
  return { cage, hub, body, blades, radius };
}
