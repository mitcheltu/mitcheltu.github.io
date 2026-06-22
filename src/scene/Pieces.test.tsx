import { describe, it, expect, vi } from 'vitest';
import ReactThreeTestRenderer from '@react-three/test-renderer';
import type * as THREE from 'three';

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

import { Pieces } from './Pieces';
import { startPosition } from '@/lib/startPosition';

describe('Pieces', () => {
  it('renders one group per piece in the start position', async () => {
    const renderer = await ReactThreeTestRenderer.create(<Pieces pieces={startPosition} />);
    const groups = renderer.scene.findAll(
      (n) => n.type === 'Group' && (n.props as Record<string, unknown>)['data-piece'] !== undefined,
    );
    expect(groups).toHaveLength(32);
  });
});
