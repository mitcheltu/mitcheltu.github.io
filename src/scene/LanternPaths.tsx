'use client';
import { useFrame } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LANTERNS } from './forestPaths';
import { groundHeight } from './player/terrain';

/** All fixtures share two draw calls; only the nearest four cast light. */
export function LanternPaths() {
  const lights = useRef<THREE.Group>(null);
  const frames = useRef<THREE.InstancedMesh>(null);
  const bulbs = useRef<THREE.InstancedMesh>(null);
  const metal = useMemo(() => {
    const parts: THREE.BufferGeometry[] = [
      new THREE.CylinderGeometry(.035,.05,1.56,8).translate(0,.78,0),
      new THREE.CylinderGeometry(.21,.21,.07,8).translate(0,1.6,0),
      new THREE.ConeGeometry(.27,.19,8).translate(0,2.01,0),
      ...[0,1,2,3].map(j => new THREE.CylinderGeometry(.012,.012,.4,5).translate(Math.cos(j*Math.PI/2)*.17,1.8,Math.sin(j*Math.PI/2)*.17)),
    ];
    const geometry = mergeGeometries(parts)!;
    parts.forEach(part => part.dispose());
    return geometry;
  }, []);
  useEffect(() => () => metal.dispose(), [metal]);
  useLayoutEffect(() => {
    const matrix = new THREE.Matrix4();
    LANTERNS.forEach((p,i) => {
      frames.current?.setMatrixAt(i,matrix.makeTranslation(p.x,groundHeight(p.x,p.z),p.z));
      bulbs.current?.setMatrixAt(i,matrix.makeTranslation(p.x,groundHeight(p.x,p.z)+1.78,p.z));
    });
    for (const mesh of [frames.current,bulbs.current]) if(mesh) { mesh.instanceMatrix.needsUpdate=true; mesh.computeBoundingSphere(); }
  }, []);
  const last = useRef(new THREE.Vector2(Infinity, Infinity));
  useFrame(({ camera }) => {
    if (Math.abs(camera.position.x-last.current.x)+Math.abs(camera.position.z-last.current.y)<.5) return;
    last.current.set(camera.position.x,camera.position.z);
    const nearest = LANTERNS.map((p,index)=>({p,index,distance:Math.hypot(camera.position.x-p.x,camera.position.z-p.z)})).sort((a,b)=>a.distance-b.distance).slice(0,4);
    lights.current?.children.forEach((child,index)=>{
      const light=child as THREE.PointLight, entry=nearest[index];
      light.position.set(entry.p.x,groundHeight(entry.p.x,entry.p.z)+1.75,entry.p.z);
      light.intensity=34*(1+Math.sin(entry.index*2.7)*.035);
    });
  });
  return <group data-lantern-paths>
    <instancedMesh ref={frames} args={[metal,undefined,LANTERNS.length]}><meshStandardMaterial color="#252a28" metalness={.7} roughness={.5}/></instancedMesh>
    <instancedMesh ref={bulbs} args={[undefined,undefined,LANTERNS.length]}><cylinderGeometry args={[.13,.13,.3,8]}/><meshStandardMaterial color="#ffd59a" emissive="#ffaf50" emissiveIntensity={3} toneMapped={false}/></instancedMesh>
    <group ref={lights}>{[0,1,2,3].map(i=><pointLight key={i} color="#ffc17a" intensity={34} distance={13} decay={2}/>)}</group>
  </group>;
}
