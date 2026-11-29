import { describe, it, expect, vi } from 'vitest';
import ReactThreeTestRenderer from '@react-three/test-renderer';
import type * as THREE from 'three';

// The test renderer has no canvas and no DOM pointer-lock target, so the
// player rig and anything that compiles a shader are stubbed. What is left is
// the part worth asserting: that the world's landmarks actually mount.
vi.mock('./player/Player', () => ({ Player: () => null }));
vi.mock('./SeatedCamera', () => ({ SeatedCamera: () => null }));
vi.mock('./Scenery', () => ({ Scenery: () => null }));
vi.mock('./PostFX', () => ({ PostFX: () => null }));
// The doorway draws the scene again into a render target, which the test renderer has no GL for.
vi.mock('./Door', () => ({ Door: () => null }));
// next/font only exists in a Next build; the sign just needs a family name.
vi.mock('@/ui/hero/fonts', () => ({ pixelFont: { style: { fontFamily: 'monospace' } } }));

vi.mock('@react-three/drei', async () => {
  const THREE = await import('three');
  const make = () => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial()));
    return g;
  };
  const useGLTF = (() => ({ scene: make() })) as unknown as {
    (): { scene: THREE.Group };
    preload: () => void;
    setDecoderPath: () => void;
  };
  useGLTF.preload = () => {};
  useGLTF.setDecoderPath = () => {};
  return { useGLTF, Html: () => null, PointerLockControls: () => null };
});

import { Scene } from './Scene';
import { CHESS } from './worldLayout';

describe('Scene', () => {
  it('mounts the chess station', async () => {
    const renderer = await ReactThreeTestRenderer.create(<Scene />);
    const station = renderer.scene.findAll(
      (n) =>
        n.type === 'Group' &&
        (n.props as Record<string, unknown>)['data-chess-station'] !== undefined,
    );
    expect(station).toHaveLength(1);
  });

  it('places the chess station where the layout says it is', async () => {
    const renderer = await ReactThreeTestRenderer.create(<Scene />);
    const [station] = renderer.scene.findAll(
      (n) =>
        n.type === 'Group' &&
        (n.props as Record<string, unknown>)['data-chess-station'] !== undefined,
    );
    const [x, , z] = (station.props as Record<string, unknown>).position as number[];
    expect(x).toBeCloseTo(CHESS.x, 5);
    expect(z).toBeCloseTo(CHESS.z, 5);
  });

  it('renders no project content — projects live on the landing page now', async () => {
    const renderer = await ReactThreeTestRenderer.create(<Scene />);
    const book = renderer.scene.findAll(
      (n) => (n.props as Record<string, unknown>)['data-book'] !== undefined,
    );
    expect(book).toHaveLength(0);
  });
});
