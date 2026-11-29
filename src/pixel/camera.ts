/**
 * The camera over the hexagon map.
 *
 * World coordinates are CSS pixels. At home the camera centre is the view
 * centre and zoom is 1, so world = screen and the name sits where it always
 * did. Projects and career stops are points elsewhere on the same endless
 * cloud; the camera flies to them (zoom out, travel, zoom back in).
 *
 * Mapping: world(s) = centre + (s - view / 2) / zoom.
 */

export type MapMode = 'home' | 'projects' | 'career';

export interface Vec { x: number; y: number }

export interface Rect { x: number; y: number; w: number; h: number }

export interface CameraFrame {
  mode: MapMode;
  index: number;
  /** World point at the centre of the screen. */
  cx: number;
  cy: number;
  zoom: number;
  /** 0..1: how far the current stop's panel has materialised. */
  reveal: number;
  /** Panel rectangle in screen CSS pixels (scales with the zoom while flying). */
  panel: Rect;
  /** 0..1: how far into a map mode we are (darkens the band under the bottom controls). */
  away: number;
  /** True while the camera is travelling. */
  moving: boolean;
}

interface Flight { fx: number; fy: number; fz: number; tx: number; ty: number; t: number; dur: number; dip: number }

export interface Camera {
  resize(w: number, h: number): void;
  go(mode: MapMode, index: number, instant?: boolean): void;
  update(dt: number): CameraFrame;
  stops(mode: MapMode): Vec[];
}

export const MODE_DIP = 0.28;   // zoom at the middle of a home <-> map flight
export const STEP_DIP = 0.72;   // zoom at the middle of a stop-to-stop flight
// The first trip to a place gets the full flight; going back somewhere already seen is quicker.
export const MODE_DUR = 2.3, MODE_DUR_REPEAT = 1.45, STEP_DUR = 0.95;
const REVEAL_IN = 0.6, REVEAL_OUT = 0.25; // seconds

const smoother = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/**
 * Where the panel sits on screen when the camera rests on a stop: as large as
 * the screen allows, leaving the top bar and bottom rail clear.
 */
export function panelRect(w: number, h: number): Rect {
  if (w < 720) {
    const top = 62, bottom = 130;
    return { x: 12, y: top, w: w - 24, h: Math.max(200, h - top - bottom) };
  }
  // Centred in the space between the top bar and the mode buttons (with the project dots above them).
  const top = 96, bottom = 150, room = h - top - bottom;
  const pw = Math.min(1080, w - 220), ph = Math.max(240, Math.min(620, room - 20));
  return { x: (w - pw) / 2, y: top + Math.max(0, (room - ph) / 2), w: pw, h: ph };
}

/**
 * Stop layout, scaled to the view. Neighbouring projects sit just over a
 * screen apart, so moving between them is a short hop with only a slight
 * zoom out.
 *
 * Projects form a ring to the lower right, the first on the side facing home.
 * `projects[0]` is the overview at the ring's centre, about a screen from
 * every project; `projects[1..n]` are the projects themselves. Career is one
 * page to the upper left.
 */
export function layoutStops(w: number, h: number, counts: { projects: number }): Record<MapMode, Vec[]> {
  const home = { x: w / 2, y: h / 2 };
  const n = counts.projects;
  const chord = Math.max(w * 1.15, 800);
  const R = n > 1 ? chord / (2 * Math.sin(Math.PI / n)) : 0;
  const dl = Math.hypot(1, 0.5), dx = 1 / dl, dy = 0.5 / dl;
  const ring = { x: home.x + dx * (R + w * 2.4), y: home.y + dy * (R + w * 2.4) };
  const a0 = Math.atan2(-dy, -dx);
  const projects = Array.from({ length: n }, (_, i) => {
    const a = a0 + (i * 2 * Math.PI) / n;
    return { x: ring.x + Math.cos(a) * R, y: ring.y + Math.sin(a) * R };
  });
  const career = [{ x: home.x - w * 2.6, y: home.y - h * 1.2 }];
  return { home: [home], projects: [ring, ...projects], career };
}

export function createCamera(counts: { projects: number }): Camera {
  let w = 1, h = 1;
  let layout = layoutStops(1, 1, counts);
  let mode: MapMode = 'home', index = 0;
  let cx = 0.5, cy = 0.5, zoom = 1, reveal = 0, away = 0;
  let flight: Flight | null = null;
  const seen = new Set<MapMode>(['home']);

  const target = () => layout[mode][index] ?? layout.home[0];
  const fly = (dur: number, dip: number) => {
    const t = target();
    flight = { fx: cx, fy: cy, fz: zoom, tx: t.x, ty: t.y, t: 0, dur, dip };
  };

  return {
    resize(nw, nh) {
      // Keep the camera on the same stop when the view changes size.
      w = nw;
      h = nh;
      layout = layoutStops(w, h, counts);
      if (!flight) {
        const t = target();
        cx = t.x;
        cy = t.y;
      } else {
        const t = target();
        flight.tx = t.x;
        flight.ty = t.y;
      }
    },
    go(next, i, instant = false) {
      const list = layout[next];
      const ni = Math.max(0, Math.min(list.length - 1, i));
      const sameMode = next === mode;
      if (sameMode && ni === index && !flight) return;
      mode = next;
      index = ni;
      if (instant) {
        seen.add(next);
        const t = target();
        cx = t.x;
        cy = t.y;
        zoom = 1;
        flight = null;
        reveal = next === 'home' ? 0 : 1;
        away = next === 'home' ? 0 : 1;
        return;
      }
      const repeat = seen.has(next);
      seen.add(next);
      fly(sameMode ? STEP_DUR : repeat ? MODE_DUR_REPEAT : MODE_DUR, sameMode ? STEP_DIP : MODE_DIP);
    },
    stops: (m) => layout[m],
    update(dt) {
      if (flight) {
        flight.t = Math.min(1, flight.t + dt / flight.dur);
        const e = smoother(flight.t);
        cx = flight.fx + (flight.tx - flight.fx) * e;
        cy = flight.fy + (flight.ty - flight.fy) * e;
        // Zoom out and back in: log-zoom eases from start to 1, minus a bump.
        const lz = Math.log(flight.fz) * (1 - e) + Math.log(flight.dip) * Math.sin(Math.PI * flight.t);
        zoom = Math.exp(lz);
        if (flight.t >= 1) {
          cx = flight.tx;
          cy = flight.ty;
          zoom = 1;
          flight = null;
        }
      }
      const t = target();
      const settled = !flight && mode !== 'home' && Math.hypot(t.x - cx, t.y - cy) < 0.5;
      reveal = settled ? Math.min(1, reveal + dt / REVEAL_IN) : Math.max(0, reveal - dt / REVEAL_OUT);
      away = mode !== 'home' ? Math.min(1, away + dt / 0.8) : Math.max(0, away - dt / 0.5);

      const base = panelRect(w, h);
      const sx = w / 2 + (t.x - cx) * zoom, sy = h / 2 + (t.y - cy) * zoom;
      const pw = base.w * zoom, ph = base.h * zoom;
      // The panel keeps its resting offset from the screen centre (it is not always centred on mobile).
      const ox = (base.x + base.w / 2 - w / 2) * zoom, oy = (base.y + base.h / 2 - h / 2) * zoom;
      const panel = { x: sx + ox - pw / 2, y: sy + oy - ph / 2, w: pw, h: ph };

      return { mode, index, cx, cy, zoom, reveal, panel, away, moving: !!flight };
    },
  };
}
