'use client';
import { useEffect, useMemo, useRef } from 'react';

import * as THREE from 'three';
import { useTexture } from '@react-three/drei';
import { CHESS } from './worldLayout';
import { FOREST_PATHS } from './forestPaths';
import { groundHeight } from './player/terrain';
import { GRID_EXTENT } from '@/lib/wornPaths';
import { useWornPaths } from './useWornPaths';
import { asset } from '@/lib/asset';

// The ground: the cap of a very large sphere, so the horizon curves gently away
// instead of ending at a visible edge. Distance fog covers the rest.

const GRASS = new THREE.Color('#666e66');
const DIRT = new THREE.Color('#30291f');

/**
 * Grass that remembers where people walked.
 *
 * Rather than a second overlaid mesh — which would z-fight against a curved
 * ground and need its own geometry — the wear texture is patched straight into
 * the standard material's shader, sampled by world-space XZ.
 */
function useGroundMaterial(wear: THREE.DataTexture | null) {
  const loaded = useTexture(['/textures/forest/ground-color.jpg', '/textures/forest/ground-normal.jpg', '/textures/forest/ground-roughness.jpg', '/textures/forest/soil-color.jpg'].map(asset));
  const maps = useMemo(() => loaded.map((original, index) => {
    const texture = original.clone();
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(90, 90);
    texture.anisotropy = 8;
    texture.colorSpace = index === 0 || index === 3 ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    texture.needsUpdate = true;
    return texture;
  }), [loaded]);
  useEffect(() => () => maps.forEach(map => map.dispose()), [maps]);
  const uniforms = useRef({
    uWear: { value: null as THREE.DataTexture | null },
    uExtent: { value: GRID_EXTENT },
    uDirt: { value: DIRT },
    uHasWear: { value: 0 },
  });

  useEffect(() => {
    uniforms.current.uWear.value = wear;
    uniforms.current.uHasWear.value = wear ? 1 : 0;
  }, [wear]);

  return useMemo(() => {
    const material = new THREE.MeshStandardMaterial({
      color: GRASS,
      map: maps[0], normalMap: maps[1], roughnessMap: maps[2],
      normalScale: new THREE.Vector2(.7, .7),
      roughness: 1,
      metalness: 0,
    });

    material.onBeforeCompile = (shader) => {
      const pathCode = FOREST_PATHS.flatMap(path => path.slice(1).map((b, i) => {
        const a = path[i];
        return `pathDistance = min(pathDistance, segmentDistance(vGroundWorld.xz, vec2(${a.x.toFixed(1)}, ${a.z.toFixed(1)}), vec2(${b.x.toFixed(1)}, ${b.z.toFixed(1)})));`;
      })).join('\n');
      shader.uniforms.uSoil = { value: maps[3] };
      shader.uniforms.uClearingCenter = { value: new THREE.Vector2(CHESS.x, CHESS.z) };
      shader.uniforms.uWear = uniforms.current.uWear;
      shader.uniforms.uExtent = uniforms.current.uExtent;
      shader.uniforms.uDirt = uniforms.current.uDirt;
      shader.uniforms.uHasWear = uniforms.current.uHasWear;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec3 vGroundWorld;',
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
           vGroundWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           varying vec3 vGroundWorld;
           uniform sampler2D uWear;
           uniform sampler2D uSoil;
           uniform vec2 uClearingCenter;
           uniform float uExtent;
           uniform float uHasWear;
           uniform vec3 uDirt;
           float segmentDistance(vec2 p, vec2 a, vec2 b) {
             vec2 ab = b - a;
             return length(p - a - ab * clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0));
           }`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float pathDistance = 1000.0;
           ${pathCode}
           float pathAmount = 1.0 - smoothstep(0.75, 1.5, pathDistance);
           vec2 fromCenter = vGroundWorld.xz - uClearingCenter;
           float edge = sin(atan(fromCenter.y, fromCenter.x) * 5.0) * 0.65;
           float clearing = 1.0 - smoothstep(7.0 + edge, 10.0 + edge, length(fromCenter));
           vec3 soil = texture2D(uSoil, vGroundWorld.xz * 0.3).rgb * vec3(0.30, 0.32, 0.30);
           diffuseColor.rgb = mix(diffuseColor.rgb, soil, max(clearing, pathAmount));
           if (uHasWear > 0.5) {
             vec2 wearUv = vGroundWorld.xz / uExtent + 0.5;
             if (wearUv.x > 0.0 && wearUv.x < 1.0 && wearUv.y > 0.0 && wearUv.y < 1.0) {
               // Bias the ramp so light traffic tints the grass and only a
               // genuinely well-used route goes fully to bare earth.
               float wear = texture2D(uWear, wearUv).r;
               diffuseColor.rgb = mix(diffuseColor.rgb, uDirt, smoothstep(0.08, 0.85, wear));
             }
           }`,
        );
    };

    // Changing onBeforeCompile after first use needs this to force a recompile.
    material.customProgramCacheKey = () => 'night-forest-paths-v2';
    return material;
  }, [maps]);
}

export function Scenery() {
  const wear = useWornPaths();
  const material = useGroundMaterial(wear);
  const ground = useMemo(() => {
    const geometry = new THREE.PlaneGeometry(360, 360, 90, 90);
    geometry.rotateX(-Math.PI / 2);
    const positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) positions.setY(i, groundHeight(positions.getX(i), positions.getZ(i)));
    geometry.computeVertexNormals();
    return geometry;
  }, []);
  useEffect(() => () => ground.dispose(), [ground]);

  useEffect(() => () => material.dispose(), [material]);

  return (
    <>
      <color attach="background" args={['#070d17']} />
      {/* Hides the sphere's silhouette and gives the world some depth. */}
      <fog attach="fog" args={['#070d17', 12, 54]} />
      <hemisphereLight args={['#93b5dd', '#151b22', 0.48]} />

      <mesh geometry={ground} receiveShadow material={material} />
    </>
  );
}
