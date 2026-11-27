'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { careerStops, projectStops } from '@/data/showcase';
import { contactLinks } from '@/data/site';
import type { CameraFrame, MapMode } from '@/pixel/camera';
import { createPixelEngine, type PixelEngine } from '@/pixel/engine';
import type { FanPose } from '@/pixel/fan';
import { FanControl } from './FanControl';
import { monoFont, pixelFont } from './fonts';
import { CareerCard, CareerList, Chevron, ProjectCard, type ExpandFrom } from './MapPanels';

const COUNTS = { projects: projectStops.length };

/**
 * The landing hero: a monochrome hexagon field driven by a small fluid
 * simulation over an endless cloud map. At home the cursor drags the air (and
 * the name with it) and the fan blows gusts. Projects and Career fly the
 * camera to stops elsewhere on the map, where hexagons turn white and join
 * into a panel; the DOM content is laid over that panel each frame.
 *
 * Projects: one per panel, round a ring, with arrows. Career: one panel listing
 * every role by title and date; a role opens into its full page, with a back arrow.
 */
export function PixelHero() {
  const rootRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<PixelEngine | null>(null);
  const fanRef = useRef<FanPose>({ x: -9999, y: -9999, angle: -2.45, on: false });
  const lastPanel = useRef('');
  const [mode, setMode] = useState<MapMode>('home');
  const [project, setProject] = useState(0);
  const [role, setRole] = useState<{ index: number; from: ExpandFrom } | null>(null);
  const reopen = useRef<number | null>(null);

  // Lay the DOM panel over the white hexagons; show its content once they have joined.
  const onFrame = useCallback((f: CameraFrame) => {
    const el = panelRef.current;
    if (!el) return;
    const p = f.panel;
    const key = `${p.x.toFixed(1)},${p.y.toFixed(1)},${p.w.toFixed(1)},${p.h.toFixed(1)}`;
    if (key !== lastPanel.current) {
      lastPanel.current = key;
      el.style.transform = `translate(${p.x}px, ${p.y}px)`;
      el.style.width = `${p.w}px`;
      el.style.height = `${p.h}px`;
    }
    const ready = String(f.mode !== 'home' && f.reveal > 0.97);
    if (el.dataset.ready !== ready) el.dataset.ready = ready;
  }, []);

  useEffect(() => {
    const root = rootRef.current, canvas = canvasRef.current;
    if (!root || !canvas) return;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const engine = createPixelEngine(canvas, {
      family: pixelFont.style.fontFamily,
      getFan: () => fanRef.current,
      reducedMotion,
      stopCounts: COUNTS,
      onFrame,
    });
    if (!engine) {
      // No WebGL: CSS places the panel on a plain white card instead (see .ph-root[data-gl='off']).
      root.dataset.gl = 'off';
      return;
    }
    engineRef.current = engine;
    root.dataset.gl = 'on';
    engine.resize(root.clientWidth, root.clientHeight);

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => engine.resize(root.clientWidth, root.clientHeight)) : null;
    ro?.observe(root);
    const io = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver(([e]) => engine.setActive(e.isIntersecting)) : null;
    io?.observe(root);
    const onMove = (e: PointerEvent) => {
      const r = root.getBoundingClientRect();
      engine.pointer(e.clientX - r.left, e.clientY - r.top);
    };
    const onLeave = () => engine.leave();
    root.addEventListener('pointermove', onMove);
    root.addEventListener('pointerleave', onLeave);
    // Fetch and parse the 3D viewer once the intro has played and the page is idle,
    // so arriving at the car's panel doesn't stall a frame on loading three.js.
    const preload = window.setTimeout(() => {
      const load = () => { void import('./graphics/CarViewer'); };
      if ('requestIdleCallback' in window) window.requestIdleCallback(load, { timeout: 4000 });
      else load();
    }, 4000);
    return () => {
      window.clearTimeout(preload);
      ro?.disconnect();
      io?.disconnect();
      root.removeEventListener('pointermove', onMove);
      root.removeEventListener('pointerleave', onLeave);
      engine.dispose();
      engineRef.current = null;
    };
  }, [onFrame]);

  const go = useCallback((m: MapMode, i = 0) => {
    setMode(m);
    setRole(null);
    if (m === 'projects') setProject(i);
    engineRef.current?.go(m, m === 'projects' ? i : 0);
  }, []);

  // Projects loop round their ring.
  const step = useCallback((d: number) => {
    const n = projectStops.length;
    go('projects', (project + d + n) % n);
  }, [project, go]);

  const closeRole = useCallback(() => {
    reopen.current = role?.index ?? null;
    setRole(null);
  }, [role]);

  // Back on the list, put focus back on the role that was open.
  useEffect(() => {
    if (role || reopen.current === null) return;
    panelRef.current?.querySelector<HTMLButtonElement>(`[data-role="${reopen.current}"]`)?.focus();
    reopen.current = null;
  }, [role]);

  useEffect(() => {
    if (mode === 'home') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (mode === 'projects' && e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
      if (mode === 'projects' && e.key === 'ArrowRight') { e.preventDefault(); step(1); }
      if (e.key === 'Escape') { if (role) closeRole(); else go('home'); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, role, step, go, closeRole]);

  const links = contactLinks.filter((l) => l.label !== 'Email');
  const email = contactLinks.find((l) => l.label === 'Email');

  return (
    <section ref={rootRef} className={`ph-root ${pixelFont.variable} ${monoFont.variable}`} data-mode={mode} aria-label="Mitchel Tu">
      <canvas ref={canvasRef} className="ph-canvas" aria-hidden="true" />
      <h1 className="ph-name">Mitchel Tu</h1>
      <nav className="ph-nav" aria-label="Main">
        {mode === 'home'
          ? <span className="ph-type ph-mark">[MT]</span>
          : <button type="button" className="ph-mark ph-mark-btn" onClick={() => go('home')} aria-label="Back to home">[MT]</button>}
        <ul className="ph-type ph-links" style={{ animationDelay: '0.3s' }}>
          {links.map((l) => (
            <li key={l.label}><a href={l.href} target="_blank" rel="noopener noreferrer">{l.label}</a></li>
          ))}
          {email && <li><a href={email.href}>Email</a></li>}
        </ul>
      </nav>

      <div ref={panelRef} className="ph-panel" data-ready="false" role="region" aria-live="polite" aria-label={mode === 'home' ? undefined : mode === 'projects' ? 'Project' : 'Career'}>
        {mode === 'projects' && <ProjectCard key={projectStops[project].id} stop={projectStops[project]} n={project + 1} total={projectStops.length} />}
        {mode === 'career' && (role
          ? <CareerCard key={careerStops[role.index].id} stop={careerStops[role.index]} from={role.from} onBack={closeRole} />
          : <CareerList onOpen={(index, from) => setRole({ index, from })} />)}
      </div>

      {mode === 'projects' && (
        <>
          <button type="button" className="ph-arrow ph-arrow-prev" onClick={() => step(-1)} aria-label="Previous project"><Chevron turn={180} /></button>
          <button type="button" className="ph-arrow ph-arrow-next" onClick={() => step(1)} aria-label="Next project"><Chevron turn={0} /></button>
          <ol className="ph-rail" aria-label="Projects">
            {projectStops.map((p, i) => (
              <li key={p.id}>
                <button type="button" onClick={() => go('projects', i)} aria-current={i === project ? 'step' : undefined} aria-label={p.title}>
                  <span className="ph-rail-dot" aria-hidden="true" />
                  <span className="ph-rail-text" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                </button>
              </li>
            ))}
          </ol>
        </>
      )}

      {mode === 'home' && (
        <div className="ph-tag">
          <p className="ph-type" style={{ animationDelay: '0.6s' }}>Software / Applied AI / Robotics</p>
          <p className="ph-type ph-dim" style={{ animationDelay: '0.9s' }}>UC Irvine — B.S. Software Eng. ’28</p>
        </div>
      )}
      <div className="ph-modes ph-type" style={{ animationDelay: '2.4s' }}>
        {mode !== 'home' && <button type="button" className="ph-modebtn ph-modebtn-home" onClick={() => go('home')}>Home</button>}
        <button type="button" className="ph-modebtn" aria-pressed={mode === 'career'} onClick={() => go('career')}>Career</button>
        <button type="button" className="ph-modebtn" aria-pressed={mode === 'projects'} onClick={() => go('projects', project)}>Projects</button>
      </div>
      <FanControl areaRef={rootRef} poseRef={fanRef} />
    </section>
  );
}

