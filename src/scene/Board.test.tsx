import { describe, it, expect, vi } from 'vitest';
import ReactThreeTestRenderer from '@react-three/test-renderer';
import type * as THREE from 'three';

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

import { Board } from './Board';

describe('Board', () => {
  it('renders the board model', async () => {
    const renderer = await ReactThreeTestRenderer.create(<Board />);
    const meshes = renderer.scene.findAllByType('Mesh');
    expect(meshes.length).toBeGreaterThanOrEqual(1);
  });
});
