'use client';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { FOREST_RENDER_DISTANCE } from './forestPaths';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface PlantPlacement { x: number; y: number; z: number; scale: number; rotation: number }
interface Part { geometry: THREE.BufferGeometry; material: THREE.Material | THREE.Material[] }

/** Small spatial batches allow frustum and distance culling, unlike one world-sized mesh. */
function Batch({ parts, placements, minDistance, maxDistance, shadows }: {
  parts: Part[]; placements: PlantPlacement[]; minDistance: number; maxDistance: number; shadows: boolean;
}) {
  const group = useRef<THREE.Group>(null);
  const center = useMemo(() => new THREE.Vector3(
    placements.reduce((n, p) => n + p.x, 0) / placements.length, 0,
    placements.reduce((n, p) => n + p.z, 0) / placements.length,
  ), [placements]);
  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    group.current?.children.forEach(child => {
      const mesh = child as THREE.InstancedMesh;
      placements.forEach((p, i) => {
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, p.rotation, 0);
        dummy.scale.setScalar(p.scale);
        dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    });
  }, [placements, parts]);
  const lastCamera = useRef(new THREE.Vector2(Infinity, Infinity));
  useFrame(({ camera }) => {
    if (Math.abs(camera.position.x - lastCamera.current.x) + Math.abs(camera.position.z - lastCamera.current.y) < .25) return;
    lastCamera.current.set(camera.position.x, camera.position.z);
    const distance = Math.hypot(camera.position.x - center.x, camera.position.z - center.z);
    if (group.current) group.current.visible = distance >= minDistance && distance < maxDistance;
  });
  return <group ref={group}>{parts.map((part, i) =>
    <instancedMesh key={i} args={[part.geometry, part.material, placements.length]} castShadow={shadows} receiveShadow dispose={null} />,
  )}</group>;
}

export function ForestInstances({ url, placements, height, minDistance = 0, maxDistance = 65, padding = 12, meshLimit, shadows = false }: {
  url: string; placements: PlantPlacement[]; height: number; minDistance?: number; maxDistance?: number; padding?: number; meshLimit?: number; shadows?: boolean;
}) {
  const { scene } = useGLTF(url);
  const parts = useMemo(() => {
    scene.updateWorldMatrix(true, true);
    const meshes: THREE.Mesh[] = [];
    scene.traverse(object => { if (object instanceof THREE.Mesh) meshes.push(object); });
    const selected = meshLimit ? [...meshes].sort((a,b) => (a.geometry.index?.count ?? a.geometry.attributes.position.count) - (b.geometry.index?.count ?? b.geometry.attributes.position.count)).slice(0,meshLimit) : meshes;
    const box = new THREE.Box3();
    for (const mesh of selected) {
      mesh.geometry.computeBoundingBox();
      box.union(mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld));
    }
    const center = box.getCenter(new THREE.Vector3());
    const factor = height / Math.max(.01, box.max.y - box.min.y);
    const normalize = new THREE.Matrix4().makeScale(factor, factor, factor)
      .multiply(new THREE.Matrix4().makeTranslation(-center.x, -box.min.y, -center.z));
    const result: Part[] = [];
    const grouped = new Map<string, { geometries: THREE.BufferGeometry[]; material: THREE.Material | THREE.Material[] }>();
    selected.forEach(object => {
      const geometry = object.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(normalize, object.matrixWorld));
      const configure = (original: THREE.Material) => {
        const material = original.clone() as THREE.MeshStandardMaterial;
        material.side = THREE.DoubleSide;
        material.shadowSide = THREE.DoubleSide;
        if (material.map) material.map.anisotropy = 4;
        material.roughness = Math.max(.65, material.roughness ?? 1);
        return material;
      };
      const key = (Array.isArray(object.material) ? object.material.map(m => m.uuid).join(',') : object.material.uuid) + Object.keys(geometry.attributes).sort().join(',');
      const existing = grouped.get(key);
      if (existing) existing.geometries.push(geometry);
      else grouped.set(key, { geometries: [geometry], material: Array.isArray(object.material) ? object.material.map(configure) : configure(object.material) });
    });
    for (const { geometries, material } of grouped.values()) {
      const merged = geometries.length > 1 ? mergeGeometries(geometries) : null;
      if (merged) {
        geometries.forEach(geometry => geometry.dispose());
        result.push({ geometry: merged, material });
      } else geometries.forEach(geometry => result.push({ geometry, material }));
    }
    return result;
  }, [scene, height, meshLimit]);
  useEffect(() => () => parts.forEach(part => {
    part.geometry.dispose();
    (Array.isArray(part.material) ? part.material : [part.material]).forEach(material => material.dispose());
  }), [parts]);
  const batches = useMemo(() => {
    const result = new Map<string, PlantPlacement[]>();
    for (const p of placements) {
      const key = `${Math.floor(p.x / 16)},${Math.floor(p.z / 16)}`;
      if (!result.has(key)) result.set(key, []);
      result.get(key)!.push(p);
    }
    return [...result.entries()];
  }, [placements]);
  return <group>{batches.map(([key, points]) => <Batch key={key} parts={parts} placements={points} minDistance={minDistance} maxDistance={Math.min(maxDistance + padding, FOREST_RENDER_DISTANCE + 12)} shadows={shadows} />)}</group>;
}
