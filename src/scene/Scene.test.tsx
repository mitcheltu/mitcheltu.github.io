import { describe, it, expect, vi } from 'vitest';
import ReactThreeTestRenderer from '@react-three/test-renderer';
import type * as THREE from 'three';

vi.mock('./CinematicCamera', () => ({ CinematicCamera: () => null }));
vi.mock('./Scenery', () => ({ Scenery: () => null }));
vi.mock('./PostFX', () => ({ PostFX: () => null }));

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
  return { useGLTF, Html: () => null };
});

import { Scene } from './Scene';

describe('Scene', () => {
  it('mounts with one hotspot group per project plus the chess station', async () => {
    const renderer = await ReactThreeTestRenderer.create(<Scene />);
    const tables = renderer.scene.findAll(
      (n) => n.type === 'Group' && (n.props as Record<string, unknown>)['data-table'] !== undefined,
    );
    const station = renderer.scene.findAll(
      (n) => n.type === 'Group' && (n.props as Record<string, unknown>)['data-chess-station'] !== undefined,
    );
    expect(tables.length).toBeGreaterThanOrEqual(5);
    expect(station).toHaveLength(1);
  });
});
