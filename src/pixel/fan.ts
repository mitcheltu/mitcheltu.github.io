import { push, type Fluid } from './fluid';

export interface FanPose {
  /** Position in CSS pixels, relative to the field. */
  x: number;
  y: number;
  /** Direction the air leaves the fan, radians (0 = right, clockwise positive). */
  angle: number;
  on: boolean;
}

const REACH = 560;   // px of throw
const SPREAD = 0.42; // cone half-angle, radians
const POWER = 260;   // peak acceleration, cells/s²

/** 0..1 — a fan that blows in pulses, with a floor so it never quite stops. */
export function gustAt(t: number): number {
  const pulse = Math.max(0, Math.sin(t * 2.4));
  return 0.35 + 0.65 * pulse * pulse;
}

/**
 * Accelerate the air in a cone in front of the fan. Strength falls off with
 * distance and toward the cone's edge, and the cone flutters a little so the
 * stream breaks into eddies instead of a laminar jet.
 */
export function blowFan(f: Fluid, fan: FanPose, cellW: number, cellH: number, t: number, dt: number): void {
  if (!fan.on) return;
  const dirX = Math.cos(fan.angle), dirY = Math.sin(fan.angle);
  const gust = gustAt(t);
  const i0 = Math.max(0, Math.floor((fan.x - REACH) / cellW)), i1 = Math.min(f.nx - 1, Math.ceil((fan.x + REACH) / cellW));
  const j0 = Math.max(0, Math.floor((fan.y - REACH) / cellH)), j1 = Math.min(f.ny - 1, Math.ceil((fan.y + REACH) / cellH));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const dx = (i + 0.5) * cellW - fan.x, dy = (j + 0.5) * cellH - fan.y;
    const along = dx * dirX + dy * dirY;
    if (along <= 0 || along > REACH) continue;
    const across = -dx * dirY + dy * dirX;
    const spread = SPREAD * (0.35 + along / REACH) * (1 + 0.15 * Math.sin(t * 7 + j * 0.6));
    const off = Math.abs(across) / (along * Math.tan(spread) + 18);
    if (off >= 1) continue;
    const a = POWER * gust * (1 - along / REACH) * (1 - off * off);
    push(f, i, j, dirX * a, dirY * a, dt);
  }
}
