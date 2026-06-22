import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { normalizeObject } from './modelNormalize';

function box(w: number, h: number, d: number, pos: [number, number, number]) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial());
  m.position.set(...pos);
  return m;
}

function bbox(o: THREE.Object3D) {
  o.updateWorldMatrix(true, true);
  return new THREE.Box3().setFromObject(o);
}

describe('normalizeObject', () => {
  it('scales to a target height and rests the base on y=0, centered on XZ', () => {
    const mesh = box(2, 4, 2, [10, 5, -7]); // off-origin, arbitrary size
    const out = normalizeObject(mesh, { targetHeight: 1, anchor: 'base' });
    const b = bbox(out);
    const size = b.getSize(new THREE.Vector3());
    const center = b.getCenter(new THREE.Vector3());
    expect(size.y).toBeCloseTo(1, 5);
    expect(b.min.y).toBeCloseTo(0, 5);
    expect(center.x).toBeCloseTo(0, 5);
    expect(center.z).toBeCloseTo(0, 5);
  });

  it('scales to a target XZ span and anchors the top at y=0', () => {
    const mesh = box(4, 1, 8, [3, 2, 1]);
    const out = normalizeObject(mesh, { targetSpan: 8, anchor: 'top' });
    const b = bbox(out);
    const size = b.getSize(new THREE.Vector3());
    expect(Math.max(size.x, size.z)).toBeCloseTo(8, 5);
    expect(b.max.y).toBeCloseTo(0, 5);
  });
});
