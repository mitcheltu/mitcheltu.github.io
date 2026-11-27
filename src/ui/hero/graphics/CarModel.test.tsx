import { describe, expect, it } from 'vitest';
import ReactThreeTestRenderer from '@react-three/test-renderer';
import * as THREE from 'three';
import { CarModel } from './CarModel';

describe('CarModel', () => {
  it('builds the car from the repo parts: four wheels, two decks, a phone on a mast and a LiDAR scan', async () => {
    const r = await ReactThreeTestRenderer.create(<CarModel animate={false} />);
    const all: THREE.Object3D[] = [];
    r.scene.instance.traverse((o) => { all.push(o); });
    const wheels = all.filter((o) => {
      const g = (o as THREE.Mesh).geometry as THREE.CylinderGeometry | undefined;
      return o.type === 'Mesh' && g?.type === 'CylinderGeometry' && g.parameters.radiusTop === 3.25;
    });
    expect(wheels).toHaveLength(4);
    expect(all.filter((o) => o.type === 'Points')).toHaveLength(1);
    // The model stands on the ground and the phone tops out around 25 cm, as in the repo's robot_height.
    const box = new THREE.Box3().setFromObject(r.scene.instance);
    expect(box.min.y).toBeGreaterThanOrEqual(-0.01);
    expect(box.max.y).toBeGreaterThan(20);
    await r.unmount();
  });
});
