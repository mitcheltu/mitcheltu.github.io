import { describe, it, expect } from 'vitest';
import ReactThreeTestRenderer from '@react-three/test-renderer';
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
