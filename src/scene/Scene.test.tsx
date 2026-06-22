import { describe, it, expect, vi } from 'vitest';
import ReactThreeTestRenderer from '@react-three/test-renderer';
import type * as THREE from 'three';

// CameraControls needs a real canvas/DOM the test renderer lacks; mock the rig
// so the smoke test exercises Board + Pieces + lighting. Scene.tsx still mounts
// <CinematicCamera /> in production.
vi.mock('./CinematicCamera', () => ({ CinematicCamera: () => null }));
// Scenery pulls in drei's <Sky>; stub it out for the headless smoke test.
vi.mock('./Scenery', () => ({ Scenery: () => null }));

// The test renderer has no WebGL/loader; stub useGLTF with a plain three scene.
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
  return { useGLTF };
});

import { Scene } from './Scene';

describe('Scene', () => {
  it('mounts with the board and 32 pieces', async () => {
    const renderer = await ReactThreeTestRenderer.create(<Scene />);
    const pieceGroups = renderer.scene.findAll(
      (n) => n.type === 'Group' && (n.props as Record<string, unknown>)['data-piece'] !== undefined,
    );
    expect(pieceGroups).toHaveLength(32);
  });
});
