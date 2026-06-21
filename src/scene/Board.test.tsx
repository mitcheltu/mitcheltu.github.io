import { describe, it, expect } from 'vitest';
import ReactThreeTestRenderer from '@react-three/test-renderer';
import { Board } from './Board';

describe('Board', () => {
  it('renders 64 square tiles', async () => {
    const renderer = await ReactThreeTestRenderer.create(<Board />);
    const meshes = renderer.scene.findAllByType('Mesh');
    // 64 tiles (board frame mesh is added in a later visual pass)
    expect(meshes.length).toBeGreaterThanOrEqual(64);
  });
});
