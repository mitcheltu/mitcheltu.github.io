import { describe, expect, it } from 'vitest';
import { FOREST_PATHS, distanceToPaths, LANTERNS, FOREST_RENDER_DISTANCE } from './forestPaths';
import { generateTrees } from './treeLayout';
import { CHESS, SPAWN, POND, DOOR_ISLAND } from './worldLayout';

describe('lantern paths', () => {
  it('connects the forest entrance, chess glade, pond and the door', () => {
    for (const point of [SPAWN, CHESS, { x: DOOR_ISLAND.x, z: DOOR_ISLAND.z + 2.2 }]) expect(distanceToPaths(point.x, point.z)).toBe(0);
    expect(distanceToPaths(POND.x + 3.4, POND.z)).toBe(0);
    for (const path of FOREST_PATHS) for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i];
      expect(distanceToPaths((a.x + b.x) / 2, (a.z + b.z) / 2)).toBeLessThan(.0001);
    }
  });
  it('keeps tree trunks out of the walking corridor', () => {
    for (const tree of generateTrees()) expect(distanceToPaths(tree.x, tree.z)).toBeGreaterThanOrEqual(2.2);
  });
  it('positions lanterns beside the route and hides the far clip behind fog', () => {
    for (const lantern of LANTERNS) expect(distanceToPaths(lantern.x, lantern.z)).toBeLessThanOrEqual(1.551);
    expect(FOREST_RENDER_DISTANCE).toBeGreaterThan(54);
  });
});
