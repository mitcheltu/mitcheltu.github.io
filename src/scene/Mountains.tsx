'use client';
import { useEffect, useMemo } from 'react';
import { SphereGeometry } from 'three';
/** Low-cost rolling ridges replace the dense perimeter forest. */
export function Mountains() {
  const geometry = useMemo(() => {
    const shape = new SphereGeometry(1, 20, 12);
    const points = shape.attributes.position;
    for (let i = 0; i < points.count; i++) {
      const x = points.getX(i), y = points.getY(i), z = points.getZ(i);
      const ridge = 1 + .12 * Math.sin(x * 8 + z * 5) * Math.sin(y * 4 + z * 3);
      points.setXYZ(i, x * ridge, y * ridge, z * ridge);
    }
    shape.computeVertexNormals();
    return shape;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const peaks = useMemo(() => Array.from({ length: 22 }, (_, i) => {
    const angle = i / 22 * Math.PI * 2;
    return { x: Math.cos(angle) * 157, z: Math.sin(angle) * 157, height: 25 + (i * 17 % 23), width: 42 + (i * 7 % 18) };
  }), []);
  return <group>{peaks.map((p, i) => <mesh key={i} geometry={geometry} position={[p.x, -15, p.z]} rotation={[0, i * 1.7, 0]} scale={[p.width, p.height, p.width * .8]}>
    <meshBasicMaterial color={i % 3 ? '#0c1420' : '#101a26'} fog={false} />
  </mesh>)}</group>;
}
