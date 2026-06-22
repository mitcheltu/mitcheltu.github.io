import { describe, it, expect, vi } from 'vitest';
import ReactThreeTestRenderer from '@react-three/test-renderer';

// drei <Html> needs a real DOM/renderer; stub it for the headless test.
vi.mock('@react-three/drei', () => ({ Html: () => null }));

import { Tables } from './Tables';
import { projects } from '@/data/projects';

describe('Tables', () => {
  it('renders one hotspot group per project', async () => {
    const renderer = await ReactThreeTestRenderer.create(<Tables />);
    const groups = renderer.scene.findAll(
      (n) => n.type === 'Group' && (n.props as Record<string, unknown>)['data-table'] !== undefined,
    );
    expect(groups).toHaveLength(projects.length);
  });
});
