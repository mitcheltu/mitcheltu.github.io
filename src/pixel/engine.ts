import { createCamera, type CameraFrame, type MapMode } from './camera';
import { fillCloud, type CloudView } from './cloud';
import { blowFan, type FanPose } from './fan';
import { createFluid, remap, stepFluid, stir, type Fluid } from './fluid';
import { FRAG, VERT } from './hexShader';
import { createInk, setInkBase, stepInk, type Ink } from './ink';
import { paintNameMask } from './nameMask';
import { createNoise } from './noise';

export interface EngineOptions {
  /** CSS font-family string for the name (from next/font). */
  family: string;
  getFan: () => FanPose;
  reducedMotion: boolean;
  stopCounts: { projects: number };
  /** Called every drawn frame with where the camera is (for positioning DOM over the panel). */
  onFrame?: (frame: CameraFrame) => void;
  /** Called whenever the name's hexagons are (re)laid out: font ready or resize. */
  onName?: (grid: NameGrid) => void;
}

/** The name at home, one ink texel per hexagon centre (see ink.ts). */
export interface NameGrid {
  cell: number;
  inkW: number;
  inkH: number;
  base: Float32Array;
}

export interface PixelEngine {
  resize(cssW: number, cssH: number): void;
  pointer(x: number, y: number): void;
  leave(): void;
  /** Fly to a stop; `instant` jumps straight there (opening a shared link). */
  go(mode: MapMode, index: number, instant?: boolean): void;
  setActive(active: boolean): void;
  dispose(): void;
}

/** Backing-store cap: hexagons are large, so >1.5x DPR or >4.2 MP buys nothing visible. */
const MAX_DPR = 1.5;
const MAX_PIXELS = 4_200_000;
const NAME_RETURN = 0.5; // per second: how quickly a smeared name re-forms
const STIR_RADIUS = 55; // CSS px: how far around the cursor the air is dragged

function compile(gl: WebGLRenderingContext, type: number, src: string): WebGLShader {
  const s = gl.createShader(type);
  if (!s) throw new Error('shader');
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
  return s;
}

function texture(gl: WebGLRenderingContext, filter: number): WebGLTexture {
  const t = gl.createTexture();
  if (!t) throw new Error('texture');
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

/** Returns null when WebGL is unavailable; the caller shows a static fallback. */
export function createPixelEngine(canvas: HTMLCanvasElement, opts: EngineOptions): PixelEngine | null {
  let gl: WebGLRenderingContext | null = null;
  try {
    gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  } catch {
    gl = null;
  }
  if (!gl) return null;
  const g = gl;

  let program: WebGLProgram;
  try {
    const p = g.createProgram();
    if (!p) return null;
    g.attachShader(p, compile(g, g.VERTEX_SHADER, VERT));
    g.attachShader(p, compile(g, g.FRAGMENT_SHADER, FRAG));
    g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS)) return null;
    program = p;
  } catch {
    return null;
  }
  g.useProgram(program);
  const buf = g.createBuffer();
  g.bindBuffer(g.ARRAY_BUFFER, buf);
  g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
  const aPos = g.getAttribLocation(program, 'aPos');
  g.enableVertexAttribArray(aPos);
  g.vertexAttribPointer(aPos, 2, g.FLOAT, false, 0, 0);
  const U = (n: string) => g.getUniformLocation(program, n);
  const uRes = U('uRes'), uCell = U('uCell'), uScale = U('uScale'), uTime = U('uTime'), uMaskT = U('uMaskT');
  const uCenter = U('uCenter'), uZoom = U('uZoom'), uPanel = U('uPanel'), uReveal = U('uReveal');
  const uBand = U('uBand');
  const uInkSize = U('uInkSize'), uInkStep = U('uInkStep');
  g.uniform1i(U('uDye'), 0);
  g.uniform1i(U('uMask'), 1);
  g.uniform1i(U('uInk'), 2);
  g.pixelStorei(g.UNPACK_ALIGNMENT, 1);
  g.activeTexture(g.TEXTURE0);
  const dyeTex = texture(g, g.LINEAR);
  g.activeTexture(g.TEXTURE1);
  const maskTex = texture(g, g.LINEAR);
  g.activeTexture(g.TEXTURE2);
  const inkTex = texture(g, g.NEAREST);

  const noise = createNoise(9);
  const camera = createCamera(opts.stopCounts);
  const maskCanvas = document.createElement('canvas');
  const maskCtx = maskCanvas.getContext('2d', { willReadFrequently: true });

  let cssW = 0, cssH = 0, scale = 1, cellCss = 14;
  let fluid: Fluid = createFluid(2, 2), bytes = new Uint8Array(4), cellW = 1, cellH = 1;
  let ink: Ink = createInk(1, 1, 14), inkBytes = new Uint8Array(ink.w * ink.h);
  let t = 0, maskT = -1, fontReady = false, frame = 0;
  let active = true, raf = 0, last = 0, lost = false;
  let view: CloudView = { cx: 0, cy: 0, zoom: 1, w: 1, h: 1 };
  let cam: CameraFrame | null = null;
  const ptr = { x: 0, y: 0, px: 0, py: 0, on: false, fresh: false };

  const paintMask = () => {
    if (!maskCtx || cssW === 0) return;
    const mw = Math.max(2, Math.round((cssW * scale) / 2)), mh = Math.max(2, Math.round((cssH * scale) / 2));
    maskCanvas.width = mw;
    maskCanvas.height = mh;
    paintNameMask(maskCtx, mw, mh, scale / 2, opts.family);
    g.activeTexture(g.TEXTURE1);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, maskCanvas);
    // The letters become ink: one value per home hexagon, read from the mask's red channel.
    const px = maskCtx.getImageData(0, 0, mw, mh).data, k = mw / cssW;
    setInkBase(ink, (x, y) => {
      const i = Math.round(x * k), j = Math.round(y * k);
      return i < 0 || j < 0 || i >= mw || j >= mh ? 0 : px[(j * mw + i) * 4] > 127 ? 1 : 0;
    });
    ink.cur.set(ink.base);
    opts.onName?.({ cell: cellCss, inkW: ink.w, inkH: ink.h, base: ink.base });
  };
  const fonts = typeof document !== 'undefined' && document.fonts ? document.fonts.load(`700 100px ${opts.family}`) : Promise.resolve([]);
  const onFont = () => { const first = !fontReady; fontReady = true; paintMask(); uploadInk(); if (first) maskT = 0; if (!raf) draw(); };
  const fontTimer = window.setTimeout(onFont, 2500);
  fonts.then(() => { window.clearTimeout(fontTimer); onFont(); }, () => {});

  const upload = () => {
    const d = fluid.dye;
    for (let k = 0; k < d.length; k++) bytes[k] = d[k] <= 0 ? 0 : d[k] >= 1 ? 255 : (d[k] * 255) | 0;
    g.activeTexture(g.TEXTURE0);
    g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, fluid.nx, fluid.ny, g.LUMINANCE, g.UNSIGNED_BYTE, bytes);
  };
  const uploadInk = () => {
    const c = ink.cur;
    for (let k = 0; k < c.length; k++) inkBytes[k] = c[k] <= 0 ? 0 : c[k] >= 1 ? 255 : (c[k] * 255) | 0;
    g.activeTexture(g.TEXTURE2);
    g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, ink.w, ink.h, g.LUMINANCE, g.UNSIGNED_BYTE, inkBytes);
  };

  const applyCamera = (c: CameraFrame) => {
    const next: CloudView = { cx: c.cx, cy: c.cy, zoom: c.zoom, w: cssW, h: cssH };
    const moved = Math.abs(next.cx - view.cx) > 0.01 || Math.abs(next.cy - view.cy) > 0.01 || Math.abs(next.zoom - view.zoom) > 1e-5;
    if (moved) {
      // Old screen x' = w/2 + (world - old centre) * old zoom, for the world point now under each cell.
      const r = view.zoom / next.zoom;
      const ax = (cssW / 2 + (next.cx - view.cx) * view.zoom - (cssW / 2) * r) / cellW;
      const ay = (cssH / 2 + (next.cy - view.cy) * view.zoom - (cssH / 2) * r) / cellH;
      remap(fluid, ax, ay, r);
    }
    view = next;
    return moved;
  };

  const draw = () => {
    const c = cam;
    g.viewport(0, 0, canvas.width, canvas.height);
    g.uniform2f(uRes, canvas.width, canvas.height);
    g.uniform1f(uCell, cellCss * scale);
    g.uniform1f(uScale, scale);
    g.uniform1f(uTime, opts.reducedMotion ? 30 : t);
    g.uniform1f(uMaskT, opts.reducedMotion && fontReady ? 30 : maskT);
    g.uniform2f(uInkSize, ink.w, ink.h);
    g.uniform2f(uInkStep, ink.tx, ink.ty);
    g.uniform2f(uCenter, view.cx, view.cy);
    g.uniform1f(uZoom, view.zoom);
    if (c) {
      g.uniform4f(uPanel, c.panel.x, c.panel.y, c.panel.w, c.panel.h);
      g.uniform1f(uReveal, c.reveal);
      g.uniform1f(uBand, c.away);
    }
    g.drawArrays(g.TRIANGLES, 0, 3);
    if (c) opts.onFrame?.(c);
  };

  const tick = (now: number) => {
    raf = 0;
    if (!active || lost) return;
    raf = requestAnimationFrame(tick);
    const dt = last ? Math.min(1 / 30, (now - last) / 1000) : 1 / 60;
    last = now;
    t += dt;
    if (maskT >= 0) maskT += dt;

    cam = camera.update(dt);
    const moving = applyCamera(cam);
    const atHome = cam.mode === 'home' && !cam.moving && Math.abs(view.zoom - 1) < 1e-4;
    // While the camera travels the cloud is refreshed every frame and pulled hard toward it, so it stays crisp.
    if (moving || frame++ % 3 === 0) fillCloud(fluid.base, fluid.nx, fluid.ny, cellW, cellH, t, noise, view);

    if (atHome && ptr.on && ptr.fresh) {
      const vx = (ptr.x - ptr.px) / dt, vy = (ptr.y - ptr.py) / dt;
      stir(fluid, ptr.x / cellW - 0.5, ptr.y / cellH - 0.5, Math.max(-60, Math.min(60, vx / cellW)), Math.max(-60, Math.min(60, vy / cellH)), STIR_RADIUS / cellW, 0.55);
    }
    if (ptr.fresh) { ptr.px = ptr.x; ptr.py = ptr.y; ptr.fresh = false; }
    if (atHome) blowFan(fluid, opts.getFan(), cellW, cellH, t, dt);
    stepFluid(fluid, dt, { relax: moving ? 2.2 : 0.3, damping: 1.1, iterations: 14 });
    stepInk(ink, fluid, cellW, cellH, dt, NAME_RETURN, atHome);
    upload();
    uploadInk();
    draw();
  };
  const start = () => { if (!raf && active && !lost && !opts.reducedMotion) { last = 0; raf = requestAnimationFrame(tick); } };
  const stop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; };

  /** Reduced motion: no animation loop, so jump the camera and draw one still frame. */
  const still = () => {
    cam = camera.update(1);
    view = { cx: cam.cx, cy: cam.cy, zoom: cam.zoom, w: cssW, h: cssH };
    fillCloud(fluid.base, fluid.nx, fluid.ny, cellW, cellH, t, noise, view);
    fluid.dye.set(fluid.base);
    upload();
    draw();
  };

  const onLost = (e: Event) => { e.preventDefault(); lost = true; stop(); };
  canvas.addEventListener('webglcontextlost', onLost);

  return {
    resize(w, h) {
      if (w < 1 || h < 1) return;
      cssW = w;
      cssH = h;
      const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
      scale = Math.min(dpr, Math.sqrt(MAX_PIXELS / (w * h)));
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      // Cost is per pixel, not per cell, so small screens can afford finer cells — they need them for the name to read.
      cellCss = w < 720 ? 7 : w < 1100 ? 11 : 14;
      camera.resize(w, h);
      cam = camera.update(0);
      view = { cx: cam.cx, cy: cam.cy, zoom: cam.zoom, w, h };
      const nx = Math.max(32, Math.min(104, Math.round(w / 15))), ny = Math.max(16, Math.round((nx * h) / w));
      if (nx !== fluid.nx || ny !== fluid.ny) {
        fluid = createFluid(nx, ny);
        bytes = new Uint8Array(nx * ny);
        g.activeTexture(g.TEXTURE0);
        g.texImage2D(g.TEXTURE_2D, 0, g.LUMINANCE, nx, ny, 0, g.LUMINANCE, g.UNSIGNED_BYTE, bytes);
      }
      cellW = w / nx;
      cellH = h / ny;
      fillCloud(fluid.base, nx, ny, cellW, cellH, t, noise, view);
      fluid.dye.set(fluid.base);
      ink = createInk(w, h, cellCss);
      inkBytes = new Uint8Array(ink.w * ink.h);
      g.activeTexture(g.TEXTURE2);
      g.texImage2D(g.TEXTURE_2D, 0, g.LUMINANCE, ink.w, ink.h, 0, g.LUMINANCE, g.UNSIGNED_BYTE, inkBytes);
      if (fontReady) paintMask();
      upload();
      uploadInk();
      draw();
      start();
    },
    pointer(x, y) {
      if (!ptr.on) { ptr.px = x; ptr.py = y; }
      ptr.x = x;
      ptr.y = y;
      ptr.on = true;
      ptr.fresh = true;
    },
    leave() { ptr.on = false; },
    go(mode, index, instant = false) {
      camera.go(mode, index, instant || opts.reducedMotion);
      if (opts.reducedMotion) still();
    },
    setActive(a) { active = a; if (a) start(); else stop(); },
    dispose() {
      stop();
      window.clearTimeout(fontTimer);
      canvas.removeEventListener('webglcontextlost', onLost);
      g.deleteTexture(dyeTex);
      g.deleteTexture(maskTex);
      g.deleteTexture(inkTex);
      g.deleteBuffer(buf);
      g.deleteProgram(program);
    },
  };
}
