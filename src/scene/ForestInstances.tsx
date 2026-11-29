'use client';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/** Where one copy stands. `color` tints it (instance colour × material/vertex colour). */
export interface PlantPlacement {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotation: number;
  /** Optional non-uniform height factor. */
  stretch?: number;
  /** Optional tilt about X and Z, radians. */
  tiltX?: number;
  tiltZ?: number;
  color?: THREE.ColorRepresentation;
}

export interface InstancePart {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  /** Use each placement's colour for this part (otherwise the material's). */
  tinted?: boolean;
}

const CHUNK = 24;

/** One spatial batch: an instanced mesh per part, hidden when the camera is far away. */
function Batch({ parts, placements, maxDistance, castShadow }: {
  parts: InstancePart[]; placements: PlantPlacement[]; maxDistance: number; castShadow: boolean;
}) {
  const group = useRef<THREE.Group>(null);
  const center = useMemo(() => new THREE.Vector2(
    placements.reduce((n, p) => n + p.x, 0) / placements.length,
    placements.reduce((n, p) => n + p.z, 0) / placements.length,
  ), [placements]);
  useLayoutEffect(() => {
    const dummy = new THREE.Object3D(), colour = new THREE.Color();
    group.current?.children.forEach((child, partIndex) => {
      const mesh = child as THREE.InstancedMesh;
      placements.forEach((p, i) => {
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(p.tiltX ?? 0, p.rotation, p.tiltZ ?? 0);
        dummy.scale.set(p.scale, p.scale * (p.stretch ?? 1), p.scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        if (parts[partIndex].tinted) mesh.setColorAt(i, colour.set(p.color ?? '#ffffff'));
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    });
  }, [placements, parts]);
  const lastCamera = useRef(new THREE.Vector2(Infinity, Infinity));
  useFrame(({ camera }) => {
    if (!Number.isFinite(maxDistance)) return;
    if (Math.abs(camera.position.x - lastCamera.current.x) + Math.abs(camera.position.z - lastCamera.current.y) < 0.5) return;
    lastCamera.current.set(camera.position.x, camera.position.z);
    const distance = Math.hypot(camera.position.x - center.x, camera.position.z - center.y);
    if (group.current) group.current.visible = distance < maxDistance + CHUNK * 0.7;
  });
  return (
    <group ref={group}>
      {parts.map((part, i) => (
        <instancedMesh key={i} args={[part.geometry, part.material, placements.length]} castShadow={castShadow} receiveShadow dispose={null} />
      ))}
    </group>
  );
}

/**
 * Thousands of copies of a few low-poly parts, batched into chunks so whole
 * patches can be culled by distance and by the frustum.
 */
export function ForestInstances({ parts, placements, maxDistance = Infinity, castShadow = false }: {
  parts: InstancePart[]; placements: PlantPlacement[]; maxDistance?: number; castShadow?: boolean;
}) {
  useEffect(() => () => parts.forEach((p) => { p.geometry.dispose(); p.material.dispose(); }), [parts]);
  const batches = useMemo(() => {
    const result = new Map<string, PlantPlacement[]>();
    for (const p of placements) {
      const key = `${Math.floor(p.x / CHUNK)},${Math.floor(p.z / CHUNK)}`;
      const list = result.get(key);
      if (list) list.push(p); else result.set(key, [p]);
    }
    return [...result.entries()];
  }, [placements]);
  return <group>{batches.map(([key, points]) => <Batch key={key} parts={parts} placements={points} maxDistance={maxDistance} castShadow={castShadow} />)}</group>;
}
