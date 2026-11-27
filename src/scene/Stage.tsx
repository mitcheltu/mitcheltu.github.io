'use client';
import { Canvas } from '@react-three/fiber';
import { Component, Suspense, useSyncExternalStore, type ReactNode } from 'react';
import { FOREST_RENDER_DISTANCE } from './forestPaths';
import { Scene } from './Scene';


function probeWebGL() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }

  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2') ?? canvas.getContext('webgl');

  return Boolean(context);
}

// Probed once and cached. useSyncExternalStore calls the snapshot on every
// render and requires a stable result, and creating a throwaway <canvas> each
// time would be wasteful besides.
let webglSupport: boolean | null = null;

function canCreateWebGLContext() {
  webglSupport ??= probeWebGL();
  return webglSupport;
}

/** Test seam: forget the cached probe between cases. */
export function __resetWebGLProbe() {
  webglSupport = null;
}

// Never subscribes: WebGL support does not change during a session.
const subscribe = () => () => {};

class WebGLFallbackBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }

    return this.props.children;
  }
}

export function Stage({ embedded = false, active = true }: { embedded?: boolean; active?: boolean }) {
  // The server has no canvas to probe, so it always renders the fallback and
  // the client swaps in the real canvas on hydration. useSyncExternalStore is
  // how you express that without setting state from an effect.
  const isWebGLAvailable = useSyncExternalStore(
    subscribe,
    canCreateWebGLContext,
    () => false,
  );

  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);

  const fallback = (
    <div
      aria-label="3D scene unavailable"
      style={{
        position: embedded ? 'absolute' : 'fixed',
        inset: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'white',
        background: 'linear-gradient(135deg, #0f172a, #111827)',
        fontSize: '1rem',
        letterSpacing: '0.04em',
      }}
    >
      3D scene unavailable
    </div>
  );

  if (!hydrated) return <div className="fixed inset-0 bg-[#030604]" aria-label="Loading forest" />;

  if (!isWebGLAvailable) {
    return fallback;
  }

  return (
    <WebGLFallbackBoundary fallback={fallback}>
      <Canvas
        shadows
        dpr={[.8, 1]}
        frameloop={active ? 'always' : 'never'}
        // First-person framing: a wider field of view than the old cinematic
        // 45°, and a near plane close enough that you can lean over a table.
        camera={{ position: [0, 1.7, 14], fov: 72, near: 0.05, far: Math.max(FOREST_RENDER_DISTANCE, 240) }}
        style={{ position: 'fixed', inset: 0 }}
      >
        <Suspense fallback={null}>
          <Scene />


        </Suspense>
      </Canvas>
    </WebGLFallbackBoundary>
  );
}
