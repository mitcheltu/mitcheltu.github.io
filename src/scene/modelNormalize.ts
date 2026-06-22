import * as THREE from 'three';

export interface NormalizeOpts {
  /** Scale uniformly so the bounding-box height (Y span) equals this. */
  targetHeight?: number;
  /** Scale uniformly so the larger XZ footprint dimension equals this. */
  targetSpan?: number;
  /** Vertical placement after centering on XZ: base→min.y=0, top→max.y=0, center→center.y=0. */
  anchor?: 'base' | 'center' | 'top';
}

/**
 * Wraps an arbitrary loaded object in a group that is uniformly scaled and
 * recentered so it drops into the board's coordinate space predictably,
 * regardless of the source model's original units / pivot. Pure geometry math
 * (no WebGL), so it runs under jsdom.
 */
export function normalizeObject(obj: THREE.Object3D, opts: NormalizeOpts): THREE.Group {
  obj.updateWorldMatrix(true, true);
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());

  let scale = 1;
  if (opts.targetHeight) scale = opts.targetHeight / size.y;
  else if (opts.targetSpan) scale = opts.targetSpan / Math.max(size.x, size.z);

  // Recenter the object on XZ and set its Y anchor in original (pre-scale) units;
  // the parent group then applies the uniform scale to everything.
  obj.position.x -= center.x;
  obj.position.z -= center.z;
  const anchor = opts.anchor ?? 'base';
  if (anchor === 'base') obj.position.y -= box.min.y;
  else if (anchor === 'top') obj.position.y -= box.max.y;
  else obj.position.y -= center.y;

  const group = new THREE.Group();
  group.add(obj);
  group.scale.setScalar(scale);
  return group;
}
