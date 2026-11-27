import { describe, expect, it } from 'vitest';
import { createCamera, layoutStops, MODE_DIP, panelRect } from './camera';

const counts = { projects: 5 };
const run = (cam: ReturnType<typeof createCamera>, seconds: number) => {
  let f = cam.update(0);
  for (let t = 0; t < seconds; t += 1 / 60) f = cam.update(1 / 60);
  return f;
};

describe('camera', () => {
  it('starts at home with world = screen', () => {
    const cam = createCamera(counts);
    cam.resize(1440, 900);
    const f = cam.update(0);
    expect([f.cx, f.cy, f.zoom, f.reveal]).toEqual([720, 450, 1, 0]);
  });

  it('flies to a stop by zooming out and back in, then materialises the panel', () => {
    const cam = createCamera(counts);
    cam.resize(1440, 900);
    cam.go('projects', 0);
    let minZoom = 1;
    for (let i = 0; i < 70; i++) minZoom = Math.min(minZoom, cam.update(1 / 60).zoom);
    expect(minZoom).toBeLessThan(0.6);
    expect(minZoom).toBeGreaterThanOrEqual(MODE_DIP - 0.01);
    const f = run(cam, 4);
    const stop = cam.stops('projects')[0];
    expect(f.zoom).toBe(1);
    expect([f.cx, f.cy]).toEqual([stop.x, stop.y]);
    expect(f.reveal).toBe(1);
    expect(f.away).toBe(1);
    expect(f.panel).toEqual(panelRect(1440, 900));
  });

  it('puts the projects on a closed ring, neighbours just over a screen apart', () => {
    const s = layoutStops(1280, 800, counts).projects.slice(1);
    const gaps = s.map((p, i) => { const q = s[(i + 1) % s.length]; return Math.hypot(q.x - p.x, q.y - p.y); });
    for (const g of gaps) expect(g).toBeCloseTo(1280 * 1.15, 3);
    // Every stop is equally far from the ring's centre.
    const cx = s.reduce((a, p) => a + p.x, 0) / s.length, cy = s.reduce((a, p) => a + p.y, 0) / s.length;
    const radii = s.map((p) => Math.hypot(p.x - cx, p.y - cy));
    expect(Math.max(...radii) - Math.min(...radii)).toBeLessThan(1e-6);
    // The first project is the one nearest home.
    const d = s.map((p) => Math.hypot(p.x - 640, p.y - 400));
    expect(d.indexOf(Math.min(...d))).toBe(0);
    expect(d[0]).toBeGreaterThan(1280 * 2);
  });

  it('puts the projects overview at the centre of the ring, a short hop from every project', () => {
    const [hub, ...ring] = layoutStops(1280, 800, counts).projects;
    expect(ring).toHaveLength(5);
    const d = ring.map((p) => Math.hypot(p.x - hub.x, p.y - hub.y));
    for (const r of d) expect(r).toBeCloseTo(d[0], 6);
    expect(d[0]).toBeLessThan(1280 * 1.1);
  });

  it('keeps the stop index in range', () => {
    const cam = createCamera(counts);
    cam.resize(1000, 800);
    cam.go('projects', 9, true);
    expect(cam.update(0).index).toBe(5);
    cam.go('projects', -1, true);
    expect(cam.update(0).index).toBe(0);
  });

  it('hides the panel while flying between stops', () => {
    const cam = createCamera(counts);
    cam.resize(1000, 800);
    cam.go('projects', 1, true);
    expect(cam.update(0).reveal).toBe(1);
    cam.go('projects', 2);
    expect(run(cam, 0.5).reveal).toBe(0);
    expect(run(cam, 3).reveal).toBe(1);
  });

  it('puts the career on one page, away from home and the projects', () => {
    const s = layoutStops(1280, 800, counts);
    expect(s.career).toHaveLength(1);
    expect(640 - s.career[0].x).toBeGreaterThan(1280 * 2);
  });

  it('fits the panel inside the screen, clear of the top bar and bottom rail', () => {
    for (const [w, h] of [[390, 844], [768, 1024], [1440, 900], [3840, 2160]]) {
      const p = panelRect(w, h);
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x + p.w).toBeLessThanOrEqual(w);
      expect(p.y).toBeGreaterThanOrEqual(60);
      expect(h - (p.y + p.h)).toBeGreaterThanOrEqual(90);
    }
  });
});
