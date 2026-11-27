'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { careerStops, projectStops } from '@/data/showcase';
import { contactLinks } from '@/data/site';
import type { CameraFrame, MapMode } from '@/pixel/camera';
import { createPixelEngine, type PixelEngine } from '@/pixel/engine';
import type { FanPose } from '@/pixel/fan';
import { FanControl } from './FanControl';
import { monoFont, pixelFont } from './fonts';
import { CareerCard, CareerList, Chevron, ProjectCard, ProjectList, type ExpandFrom } from './MapPanels';

const COUNTS = { projects: projectStops.length };

/**
 * The landing hero: a monochrome hexagon field driven by a small fluid
 * simulation over an endless cloud map. At home the cursor drags the air (and
 * the name with it) and the fan blows gusts. Projects and Career fly the
 * camera to stops elsewhere on the map, where hexagons turn white and join
 * into a panel; the DOM content is laid over that panel each frame.
 *
 * Projects: an overview listing every project with its keywords, at the centre
 * of a ring; a project flies out to its own panel on the ring, with arrows round
 * it and a back arrow home to the overview. Career: one panel listing every role
 * by title and date; a role opens into its full page, with a back arrow.
 */
export function PixelHero() {
  const rootRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<PixelEngine | null>(null);
  const fanRef = useRef<FanPose>({ x: -9999, y: -9999, angle: -2.45, on: false });
  const lastPanel = useRef('');
  const [mode, setMode] = useState<MapMode>('home');
  /** The open project, or null for the overview of them all. */
  const [project, setProject] = useState<number | null>(null);
  const [role, setRole] = useState<{ index: number; from: ExpandFrom } | null>(null);
  const reopen = useRef<number | null>(null);
  // Focus to move once the next panel has materialised (it is hidden until then).
  const pendingFocus = useRef<string | null>(null);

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
    if (el.dataset.ready !== ready) {
      el.dataset.ready = ready;
      if (ready === 'true' && pendingFocus.current) {
        el.querySelector<HTMLElement>(pendingFocus.current)?.focus();
        pendingFocus.current = null;
      }
    }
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

  // Projects stop 0 is the overview; project i sits at stop i + 1.
  const go = useCallback((m: MapMode, p: number | null = null, focus: string | null = null) => {
    setMode(m);
    setRole(null);
    setProject(m === 'projects' ? p : null);
    pendingFocus.current = focus;
    engineRef.current?.go(m, m === 'projects' && p !== null ? p + 1 : 0);
  }, []);

  // Without WebGL the panel is always shown, so move focus straight away.
  useEffect(() => {
    if (engineRef.current || !pendingFocus.current) return;
    panelRef.current?.querySelector<HTMLElement>(pendingFocus.current)?.focus();
    pendingFocus.current = null;
  }, [mode, project]);

  // Projects loop round their ring.
  const step = useCallback((d: number) => {
    if (project === null) return;
    const n = projectStops.length;
    go('projects', (project + d + n) % n);
  }, [project, go]);

  const openProject = useCallback((i: number) => go('projects', i, '.ph-back'), [go]);
  const allProjects = useCallback(() => go('projects', null, `[data-project="${project}"]`), [project, go]);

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
      if (project !== null && e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
      if (project !== null && e.key === 'ArrowRight') { e.preventDefault(); step(1); }
      if (e.key === 'Escape') {
        if (role) closeRole();
        else if (project !== null) allProjects();
        else go('home');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, role, project, step, go, closeRole, allProjects]);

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

      <div ref={panelRef} className="ph-panel" data-ready="false" role="region" aria-live="polite" aria-label={mode === 'home' ? undefined : mode === 'career' ? 'Career' : project === null ? 'Projects' : 'Project'}>
        {mode === 'projects' && (project === null
          ? <ProjectList onOpen={openProject} />
          : <ProjectCard key={projectStops[project].id} stop={projectStops[project]} n={project + 1} total={projectStops.length} onBack={allProjects} />)}
        {mode === 'career' && (role
          ? <CareerCard key={careerStops[role.index].id} stop={careerStops[role.index]} from={role.from} onBack={closeRole} />
          : <CareerList onOpen={(index, from) => setRole({ index, from })} />)}
      </div>

      {mode === 'projects' && project !== null && (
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
        <button type="button" className="ph-modebtn" aria-pressed={mode === 'projects'} onClick={() => go('projects')}>Projects</button>
      </div>
      <FanControl areaRef={rootRef} poseRef={fanRef} />
    </section>
  );
}

