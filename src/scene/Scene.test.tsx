import { describe, it, expect, vi } from 'vitest';
import ReactThreeTestRenderer from '@react-three/test-renderer';
import { Scene } from './Scene';

// CameraControls needs a real canvas/DOM the test renderer lacks; mock the rig
// so the smoke test exercises Board + Pieces + lighting. Scene.tsx still mounts
// <CinematicCamera /> in production.
vi.mock('./CinematicCamera', () => ({ CinematicCamera: () => null }));

describe('Scene', () => {
  it('mounts with board tiles and 32 pieces', async () => {
    const renderer = await ReactThreeTestRenderer.create(<Scene />);
    const pieceGroups = renderer.scene.findAll(
      (n) => n.type === 'Group' && (n.props as Record<string, unknown>)['data-piece'] !== undefined,
    );
    expect(pieceGroups).toHaveLength(32);
  });
});
