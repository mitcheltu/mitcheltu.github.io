'use client';

import { useCallback, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { careerStops, projectStops } from '@/data/showcase';
import { contactLinks } from '@/data/site';
import type { CameraFrame, MapMode } from '@/pixel/camera';
import { createPixelEngine, type PixelEngine } from '@/pixel/engine';
import { createPortal, HITS_TO_BREAK, type Portal, type PortalHint } from '@/portal/portal';
import { HANDOFF_KEY, type PortalHandoff } from '@/portal/vines';
import type { FanPose } from '@/pixel/fan';
import { FanControl } from './FanControl';
import { monoFont, pixelFont, sansFont } from './fonts';
import { CareerCard, CareerList, Chevron, ProjectCard, ProjectList, type ExpandFrom } from './MapPanels';
import { careerRoute, HOME, parseHash, projectsRoute, routeToHash, type Route } from './route';

const COUNTS = { projects: projectStops.length };

const HINTS: Record<PortalHint, string> = {
  none: 'Click the name',
  keep: '',
  ready: 'Step in · Esc mends',
  elsewhere: 'Only the name breaks',
  entering: '',
};

// Light leaking off the rim: angle (deg), delay (s), and whether it is a long wisp or a mote.
const MOTES: [number, number, boolean][] = [
  [8, 0, false], [37, 1.1, true], [71, 0.5, false], [98, 1.7, false], [126, 0.2, true], [152, 1.3, false],
  [181, 0.8, false], [207, 2.0, true], [236, 0.4, false], [263, 1.5, false], [291, 0.9, true], [318, 1.9, false],
  [342, 0.6, false], [55, 2.3, false], [196, 2.6, false], [300, 2.4, true],
];

/** The way in: a hexagon rift, white light glowing round its rim and leaking out of it. */
function PortalRift() {
  return (
    <>
      <span className="ph-go-rays" aria-hidden="true" />
      <span className="ph-go-motes" aria-hidden="true">
        {MOTES.map(([a, d, wisp]) => (
          <i key={a} data-wisp={wisp} style={{ rotate: `${a}deg`, animationDelay: `${d}s` }} />
        ))}
      </span>
      <span className="ph-go-rim" aria-hidden="true">
        <span className="ph-go-hex">
          <span className="ph-go-in"><span className="ph-go-swirl" /></span>
        </span>
      </span>
      <svg className="ph-go-arrow" viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
        <path d="M5 12h12m-5-5 5 5-5 5" fill="none" stroke="#0a0a0a" strokeWidth="2.6" strokeLinecap="square" />
      </svg>
    </>
  );
}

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
 *
 * At home the name is also a wall: clicks break it open, a few hexagons at a
 * time, onto a portal into the 3D world (see src/portal/portal.ts).
 */
export function PixelHero() {
  const rootRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const portalCanvasRef = useRef<HTMLCanvasElement>(null);
  const portalRef = useRef<Portal | null>(null);
  const goRef = useRef<HTMLButtonElement>(null);
  const goAt = useRef<{ x: number; y: number } | null>(null);
  const router = useRouter();
  const [hint, setHint] = useState<PortalHint>('none');
  const [hits, setHits] = useState(0);
  const modeRef = useRef<MapMode>('home');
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
  const current = useRef<Route>(HOME);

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

  // The way-in icon, pinned in the middle of where the name was.
  const showGo = useCallback((at: { x: number; y: number } | null) => {
    const go = goRef.current;
    if (!go) return;
    goAt.current = at;
    // `translate`, not `transform`: CSS scales after `transform`, which would fling the
    // button away from the cursor whenever anything inside it grew on hover.
    if (at) go.style.translate = `${at.x}px ${at.y}px`;
    go.dataset.show = String(!!at);
    go.tabIndex = at ? 0 : -1;
  }, []);

  // Through the wall: the vines cover the screen, then the world page ungrows them.
  const goWorld = useCallback((origin: { x: number; y: number }, sources: { x: number; y: number }[]) => {
    const root = rootRef.current;
    const w = root?.clientWidth ?? window.innerWidth, h = root?.clientHeight ?? window.innerHeight;
    const handoff: PortalHandoff = { x: origin.x, y: origin.y, w, h, at: Date.now(), sources: sources.map((s) => [s.x / w, s.y / h]) };
    try { window.sessionStorage.setItem(HANDOFF_KEY, JSON.stringify(handoff)); } catch { /* private mode: the world just fades in */ }
    // Behind the swap, so a frame between pages is leaves rather than black.
    document.body.style.background = '#173b22';
    router.push('/world?entry=portal');
  }, [router]);

  useEffect(() => {
    const root = rootRef.current, canvas = canvasRef.current, portalCanvas = portalCanvasRef.current;
    if (!root || !canvas) return;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const portal = portalCanvas ? createPortal(portalCanvas, {
      reducedMotion,
      onShake: (dx, dy) => { canvas.style.transform = dx || dy ? `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px)` : ''; },
      onHint: (h) => {
        setHint(h);
        if (h === 'entering') root.dataset.portal = 'entering';
        if (h === 'none' || h === 'entering') { goAt.current = null; if (goRef.current) goRef.current.dataset.show = 'false'; }
        // Once the whole name has come away, the way in sits in the middle of where it was.
        if (h === 'ready') window.setTimeout(() => { if (portalRef.current?.centre()) showGo(portalRef.current.centre()); }, 900);
        if (h === 'keep') router.prefetch('/world');
      },
      onHits: setHits,
      onCovered: goWorld,
    }) : null;
    portalRef.current = portal;
    const engine = createPixelEngine(canvas, {
      family: pixelFont.style.fontFamily,
      getFan: () => fanRef.current,
      reducedMotion,
      stopCounts: COUNTS,
      onFrame,
      onName: (grid) => portal?.setGrid(grid),
    });
    if (!engine) {
      // No WebGL: CSS places the panel on a plain white card instead (see .ph-root[data-gl='off']).
      root.dataset.gl = 'off';
      portal?.dispose();
      portalRef.current = null;
      return;
    }
    engineRef.current = engine;
    root.dataset.gl = 'on';
    const size = () => {
      portal?.resize(root.clientWidth, root.clientHeight);
      engine.resize(root.clientWidth, root.clientHeight);
    };
    size();

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(size) : null;
    ro?.observe(root);
    const io = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver(([e]) => engine.setActive(e.isIntersecting)) : null;
    io?.observe(root);
    const local = (e: MouseEvent) => {
      const r = root.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    // Anything with its own job (links, buttons, the fan) is not part of the wall.
    const onWall = (e: Event) => modeRef.current === 'home' && !(e.target as Element | null)?.closest?.('a, button, .ph-fan');
    const onMove = (e: PointerEvent) => {
      const p = local(e);
      engine.pointer(p.x, p.y);
      if (!portal) return;
      root.style.cursor = onWall(e) && portal.hover(p.x, p.y) === 'break' ? 'pointer' : '';
    };
    const onLeave = () => engine.leave();
    const onClick = (e: MouseEvent) => {
      if (!portal || !onWall(e)) return;
      const p = local(e);
      // Clicks only ever break: the icon in the middle is the one way through.
      portal.click(p.x, p.y);
    };
    root.addEventListener('pointermove', onMove);
    root.addEventListener('pointerleave', onLeave);
    root.addEventListener('click', onClick);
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
      root.removeEventListener('click', onClick);
      engine.dispose();
      engineRef.current = null;
      portal?.dispose();
      portalRef.current = null;
    };
  }, [onFrame, goWorld, router, showGo]);

  // The wall only exists at home: leaving mends it, and so does Esc.
  useEffect(() => {
    modeRef.current = mode;
    if (mode !== 'home') { portalRef.current?.mend(); return; }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') portalRef.current?.mend(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode]);

  const stepIn = useCallback(() => {
    const at = goAt.current;
    if (!at) return;
    goAt.current = null;
    if (goRef.current) goRef.current.dataset.show = 'false';
    portalRef.current?.enter(at.x, at.y);
  }, []);

  const enterWorld = useCallback((e: ReactMouseEvent) => {
    const portal = portalRef.current;
    if (!portal || modeRef.current !== 'home') return; // a plain link otherwise
    e.preventDefault();
    portal.enter();
  }, []);

  // Show a route. Projects stop 0 is the overview; project i sits at stop i + 1.
  // Opening or closing a role happens in place, so the camera stays put for it.
  const apply = useCallback((r: Route, focus: string | null = null, from?: ExpandFrom, instant = false) => {
    current.current = r;
    setMode(r.mode);
    setProject(r.project);
    setRole(r.role === null ? null : { index: r.role, from: from ?? { top: 0, bottom: 0 } });
    pendingFocus.current = focus;
    engineRef.current?.go(r.mode, r.mode === 'projects' && r.project !== null ? r.project + 1 : 0, instant);
  }, []);

  // Every move gets its own address, so links can be shared and Back works.
  const navigate = useCallback((r: Route, focus: string | null = null, from?: ExpandFrom) => {
    apply(r, focus, from);
    const hash = routeToHash(r);
    if (window.location.hash.replace(/^#/, '') !== hash) {
      window.history.pushState(null, '', hash ? `#${hash}` : window.location.pathname + window.location.search);
    }
  }, [apply]);

  useEffect(() => {
    const sync = (instant: boolean) => {
      const r = parseHash(window.location.hash);
      if (routeToHash(r) !== routeToHash(current.current)) apply(r, null, undefined, instant);
    };
    const onNav = () => sync(false);
    // Opened from a shared link: start on that page, without the flight.
    const first = window.setTimeout(() => sync(true), 0);
    window.addEventListener('popstate', onNav);
    window.addEventListener('hashchange', onNav);
    return () => {
      window.clearTimeout(first);
      window.removeEventListener('popstate', onNav);
      window.removeEventListener('hashchange', onNav);
    };
  }, [apply]);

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
    navigate(projectsRoute((project + d + n) % n));
  }, [project, navigate]);

  const openProject = useCallback((i: number) => navigate(projectsRoute(i), '.ph-back'), [navigate]);
  const allProjects = useCallback(() => navigate(projectsRoute(), `[data-project="${project}"]`), [project, navigate]);
  const goHome = useCallback(() => navigate(HOME), [navigate]);

  const closeRole = useCallback(() => {
    reopen.current = role?.index ?? null;
    navigate(careerRoute());
  }, [role, navigate]);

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
        else goHome();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, role, project, step, goHome, closeRole, allProjects]);

  const links = contactLinks.filter((l) => l.label !== 'Email');
  const email = contactLinks.find((l) => l.label === 'Email');

  return (
    <section ref={rootRef} className={`ph-root ${pixelFont.variable} ${monoFont.variable} ${sansFont.variable}`} data-mode={mode} aria-label="Mitchel Tu">
      <canvas ref={canvasRef} className="ph-canvas" aria-hidden="true" />
      <canvas ref={portalCanvasRef} className="ph-portal" aria-hidden="true" />
      {mode === 'home' && (
        <button ref={goRef} type="button" className="ph-portal-go" data-show="false" tabIndex={-1} onClick={stepIn} aria-label="Step into the world">
          <PortalRift />
        </button>
      )}
      <h1 className="ph-name">Mitchel Tu</h1>
      <nav className="ph-nav" aria-label="Main">
        {mode === 'home'
          ? <span className="ph-type ph-mark">[MT]</span>
          : <button type="button" className="ph-mark ph-mark-btn" onClick={goHome} aria-label="Back to home">[MT]</button>}
        <ul className="ph-type ph-links" style={{ animationDelay: '0.3s' }}>
          {links.map((l) => (
            <li key={l.label}><a href={l.href} target="_blank" rel="noopener noreferrer">{l.label}</a></li>
          ))}
          {email && <li><a href={email.href}>Email</a></li>}
          <li><Link href="/world" onClick={enterWorld}>World</Link></li>
        </ul>
      </nav>

      <div ref={panelRef} className="ph-panel" data-ready="false" role="region" aria-live="polite" aria-label={mode === 'home' ? undefined : mode === 'career' ? 'Career' : project === null ? 'Projects' : 'Project'}>
        {mode === 'projects' && (project === null
          ? <ProjectList onOpen={openProject} />
          : <ProjectCard key={projectStops[project].id} stop={projectStops[project]} n={project + 1} total={projectStops.length} onBack={allProjects} />)}
        {mode === 'career' && (role
          ? <CareerCard key={careerStops[role.index].id} stop={careerStops[role.index]} from={role.from} onBack={closeRole} />
          : <CareerList onOpen={(index, from) => navigate(careerRoute(index), null, from)} />)}
      </div>

      {mode === 'projects' && project !== null && (
        <>
          <button type="button" className="ph-arrow ph-arrow-prev" onClick={() => step(-1)} aria-label="Previous project"><Chevron turn={180} /></button>
          <button type="button" className="ph-arrow ph-arrow-next" onClick={() => step(1)} aria-label="Next project"><Chevron turn={0} /></button>
          <ol className="ph-rail" aria-label="Projects">
            {projectStops.map((p, i) => (
              <li key={p.id}>
                <button type="button" onClick={() => navigate(projectsRoute(i))} aria-current={i === project ? 'step' : undefined} aria-label={p.title}>
                  <span className="ph-rail-dot" aria-hidden="true" />
                  <span className="ph-rail-text" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                </button>
              </li>
            ))}
          </ol>
        </>
      )}

      {mode === 'home' && (
        <p className="ph-portal-hint" data-hint={hint} aria-live="polite">
          {hint === 'keep'
            ? <span className="ph-hits" aria-label={`${hits} of ${HITS_TO_BREAK}`}>{Array.from({ length: HITS_TO_BREAK }, (_, i) => <i key={i} data-on={i < hits} />)}</span>
            : HINTS[hint]}
        </p>
      )}
      {mode === 'home' && (
        <div className="ph-tag">
          <p className="ph-type" style={{ animationDelay: '0.6s' }}>Software / Applied AI / Robotics</p>
          <p className="ph-type ph-dim" style={{ animationDelay: '0.9s' }}>UC Irvine — B.S. Software Eng. ’28</p>
        </div>
      )}
      <div className="ph-modes ph-type" style={{ animationDelay: '2.4s' }}>
        {mode !== 'home' && <button type="button" className="ph-modebtn ph-modebtn-home" onClick={goHome}>Home</button>}
        <button type="button" className="ph-modebtn" aria-pressed={mode === 'career'} onClick={() => navigate(careerRoute())}>Career</button>
        <button type="button" className="ph-modebtn" aria-pressed={mode === 'projects'} onClick={() => navigate(projectsRoute())}>Projects</button>
      </div>
      <FanControl areaRef={rootRef} poseRef={fanRef} />
    </section>
  );
}

