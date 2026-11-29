'use client';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CHESS, POND, POND_RADIUS } from './worldLayout';
import { distanceToPaths } from './forestPaths';
import { BEACH_WIDTH, beachDepth, groundHeight, shoreAt, WATER_Y, WORLD_RADIUS } from './player/terrain';
import { GRID_EXTENT } from '@/lib/wornPaths';
import { useWornPaths } from './useWornPaths';
import { flat, PALETTE } from './lowPoly';
import { FOG_COLOR, MOON_DIR, Sky, SUN_DIR } from './Sky';

// The island: flat-shaded grass ringed by a beach that runs down under a
// living sea. Waves roll across the water and wash up the sand in lines of
// foam. The ground follows terrain.ts exactly, so walking stays analytic.

/** The ground mesh reaches this far out under the sea. */
const SEABED_REACH = 30;
/** Waves are full height inside this radius and calm to nothing by WATER_FADE. */
const WATER_INNER = 150;
const WATER_FADE = 175;

const hash = (x: number, z: number) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };

/** Distance past the start of the beach at which the ground meets the sea, for one direction. */
export function waterlineAt(angle: number): number {
  const c = Math.cos(angle), s = Math.sin(angle), start = shoreAt(angle) - BEACH_WIDTH;
  let lo = 0, hi = SEABED_REACH;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2, r = start + mid;
    if (groundHeight(c * r, s * r) > WATER_Y) lo = mid; else hi = mid;
  }
  return lo;
}

/** Grass inland, paler on the paths and in the clearing, sand on the beach, darker sand under the sea. */
function useGround() {
  return useMemo(() => {
    const reach = WORLD_RADIUS + SEABED_REACH;
    const plane = new THREE.PlaneGeometry(reach * 2, reach * 2, 170, 170).rotateX(-Math.PI / 2);
    const p = plane.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), z = p.getZ(i);
      const a = Math.atan2(z, x), r = Math.hypot(x, z), e = shoreAt(a) + SEABED_REACH - BEACH_WIDTH;
      if (r > e) { x *= e / r; z *= e / r; }
      // Facets on the grass, but none where the stones, pond and table lie flat.
      const inland = beachDepth(x, z) < -1;
      const still = !inland || distanceToPaths(x, z) < 2 || Math.hypot(x - POND.x, z - POND.z) < POND_RADIUS + 1.5 || Math.hypot(x - CHESS.x, z - CHESS.z) < 3;
      p.setXYZ(i, x, groundHeight(x, z) + (still ? 0 : (hash(x, z) - 0.5) * 0.12), z);
    }
    const geometry = plane.toNonIndexed();
    plane.dispose();
    const pos = geometry.attributes.position, colours = new Float32Array(pos.count * 3);
    const grass = new THREE.Color(PALETTE.ground), clearing = new THREE.Color(PALETTE.clearing), sand = new THREE.Color(PALETTE.sand);
    const wet = new THREE.Color('#cdb47e'), deep = new THREE.Color('#6fae9c'), c = new THREE.Color();
    for (let f = 0; f < pos.count; f += 3) {
      const cx = (pos.getX(f) + pos.getX(f + 1) + pos.getX(f + 2)) / 3, cz = (pos.getZ(f) + pos.getZ(f + 1) + pos.getZ(f + 2)) / 3;
      const s = beachDepth(cx, cz), y = groundHeight(cx, cz);
      c.copy(grass).offsetHSL(0, 0, (hash(cx, cz) - 0.5) * 0.05);
      const fromTable = Math.hypot(cx - CHESS.x, cz - CHESS.z);
      if (fromTable < 7) c.lerp(clearing, Math.min(1, (7 - fromTable) / 2));
      const path = distanceToPaths(cx, cz);
      if (path < 1.8) c.lerp(clearing, Math.min(1, (1.8 - path) / 1.2));
      if (s > -1.2) c.lerp(sand, Math.min(1, (s + 1.2) / 1.6)).offsetHSL(0, 0, (hash(cz, cx) - 0.5) * 0.04);
      if (y < WATER_Y + 0.35) c.lerp(wet, Math.min(1, (WATER_Y + 0.35 - y) / 0.4));
      if (y < WATER_Y - 0.3) c.lerp(deep, Math.min(1, (WATER_Y - 0.3 - y) / 4));
      for (let k = 0; k < 3; k++) c.toArray(colours, (f + k) * 3);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    geometry.computeVertexNormals();
    return geometry;
  }, []);
}

/**
 * Grass that remembers where people walked: the wear texture is patched
 * straight into the ground material, sampled by world-space XZ.
 */
function useGroundMaterial(wear: THREE.DataTexture | null) {
  const uniforms = useRef({
    uWear: { value: null as THREE.DataTexture | null },
    uExtent: { value: GRID_EXTENT },
    uDirt: { value: new THREE.Color('#c9a46b') },
    uHasWear: { value: 0 },
  });
  useEffect(() => {
    uniforms.current.uWear.value = wear;
    uniforms.current.uHasWear.value = wear ? 1 : 0;
  }, [wear]);
  return useMemo(() => {
    const material = flat('#ffffff', { vertexColors: true, roughness: 1 });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms.current);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vGroundWorld;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvGroundWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 vGroundWorld;
          uniform sampler2D uWear;
          uniform float uExtent;
          uniform float uHasWear;
          uniform vec3 uDirt;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          if (uHasWear > 0.5 && vGroundWorld.y > ${WATER_Y.toFixed(2)} + 0.6) {
            vec2 wearUv = vGroundWorld.xz / uExtent + 0.5;
            if (wearUv.x > 0.0 && wearUv.x < 1.0 && wearUv.y > 0.0 && wearUv.y < 1.0) {
              // Light traffic tints the grass; only a well-used route goes to bare earth.
              float wear = texture2D(uWear, wearUv).r;
              diffuseColor.rgb = mix(diffuseColor.rgb, uDirt, smoothstep(0.08, 0.85, wear));
            }
          }`);
    };
    material.customProgramCacheKey = () => 'soft-poly-ground-v2';
    return material;
  }, []);
}

const WAVES = /* glsl */ `
  float waveAt(vec2 p, float t) {
    return 0.15 * sin(dot(p, vec2(0.23, 0.15)) + t * 1.1)
         + 0.1 * sin(dot(p, vec2(-0.19, 0.31)) + t * 1.45)
         + 0.06 * sin(dot(p, vec2(0.47, -0.39)) + t * 2.2)
         // A swell rolling in towards the island.
         + 0.12 * sin(length(p) * 0.6 + t * 1.7);
  }
`;

/** The sea: a faceted disc that heaves, lighter and clearer over the sand, then calm out to the horizon. */
function Sea() {
  const sea = useRef<THREE.Mesh>(null);
  const { geometry, material, outer } = useMemo(() => {
    const time = { value: 0 };
    const plane = new THREE.PlaneGeometry(WATER_FADE * 2, WATER_FADE * 2, 150, 150).rotateX(-Math.PI / 2);
    const p = plane.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z);
      if (r > WATER_FADE) p.setXYZ(i, (x / r) * WATER_FADE, 0, (z / r) * WATER_FADE);
    }
    const geometry = plane;
    const material = new THREE.MeshStandardMaterial({ color: PALETTE.water, roughness: 0.22, metalness: 0.08, flatShading: true, transparent: true, opacity: 0.86 });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = time;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\nuniform float uTime;\nvarying vec3 vSea;\n${WAVES}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float calm = 1.0 - smoothstep(${WATER_INNER.toFixed(1)}, ${WATER_FADE.toFixed(1)}, length(position.xz));
          transformed.y += waveAt(position.xz, uTime) * calm;
          vSea = transformed;`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vSea;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          float open = smoothstep(${(WORLD_RADIUS - 6).toFixed(1)}, ${(WORLD_RADIUS + 30).toFixed(1)}, length(vSea.xz));
          diffuseColor.rgb = mix(vec3(0.42, 0.86, 0.86), diffuseColor.rgb, open);
          diffuseColor.a = mix(0.55, 0.92, open);
          // Crests catch the light.
          diffuseColor.rgb += vec3(0.3) * smoothstep(0.2, 0.36, vSea.y);`);
    };
    material.customProgramCacheKey = () => 'soft-poly-sea-v1';
    material.userData.time = time;
    const outer = new THREE.MeshStandardMaterial({ color: PALETTE.water, roughness: 0.3, metalness: 0.05, transparent: true, opacity: 0.92 });
    return { geometry, material, outer };
  }, []);
  useEffect(() => () => { geometry.dispose(); material.dispose(); outer.dispose(); }, [geometry, material, outer]);
  useFrame((_, dt) => {
    const time = (sea.current?.material as THREE.Material | undefined)?.userData.time as { value: number } | undefined;
    if (time) time.value += Math.min(dt, 0.1);
  });
  return (
    <group position={[0, WATER_Y, 0]}>
      <mesh ref={sea} geometry={geometry} material={material} receiveShadow />
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={outer}>
        <ringGeometry args={[WATER_FADE - 0.5, 900, 96, 1]} />
      </mesh>
    </group>
  );
}

/**
 * Waves washing up the beach: a band of foam draped over the sand round the
 * whole coast. Lines of foam rush up the slope, slow, and fade, a few seconds
 * apart, broken up along the shore so they never read as rings.
 */
function Swash() {
  const band = useRef<THREE.Mesh>(null);
  const { geometry, material } = useMemo(() => {
    const SEG = 360, ROWS = 12, FROM = -4.5, TO = 0.8;
    const positions: number[] = [], uvs: number[] = [], index: number[] = [];
    for (let i = 0; i <= SEG; i++) {
      const a = (i / SEG) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const start = shoreAt(a) - BEACH_WIDTH, line = waterlineAt(a);
      for (let j = 0; j <= ROWS; j++) {
        const u = FROM + ((TO - FROM) * j) / ROWS, r = start + line + u;
        positions.push(c * r, Math.max(groundHeight(c * r, s * r), WATER_Y) + 0.035, s * r);
        uvs.push(i / SEG, u);
        if (i < SEG && j < ROWS) {
          const k = i * (ROWS + 1) + j, n = k + ROWS + 1;
          index.push(k, n, k + 1, k + 1, n, n + 1);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(index);
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      uniforms: { uTime: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        float h(float x) { return fract(sin(x * 91.7) * 43758.5); }
        float n(float x) { float i = floor(x), f = fract(x); return mix(h(i), h(i + 1.0), f * f * (3.0 - 2.0 * f)); }
        void main() {
          float along = vUv.x * 360.0, u = vUv.y, a = 0.0;
          for (int k = 0; k < 3; k++) {
            float fk = float(k);
            // Each stretch of coast is a little out of step with the next.
            float p = fract(uTime * 0.14 + fk / 3.0 + n(along * 0.08 + fk * 7.0) * 0.35);
            float reach = 0.6 - 4.4 * (1.0 - (1.0 - p) * (1.0 - p)) * (0.7 + 0.3 * n(along * 0.21 + fk * 3.0));
            float front = smoothstep(0.75, 0.0, abs(u - reach)) * (1.0 - p * 0.8);
            float wash = step(reach, u) * step(u, 0.6) * 0.4 * (1.0 - p) * (1.0 - p);
            a = max(a, front * (0.55 + 0.45 * n(along * 1.3 + fk * 11.0 + uTime)) + wash);
          }
          // A steady fringe where the sea meets the sand.
          a = max(a, smoothstep(0.8, 0.0, abs(u - 0.15)) * 0.5 * (0.6 + 0.4 * n(along * 0.9 + uTime * 0.6)));
          gl_FragColor = vec4(vec3(1.0), min(1.0, a * 1.1));
          #include <colorspace_fragment>
        }
      `,
    });
    return { geometry, material };
  }, []);
  useEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);
  useFrame((_, dt) => {
    const m = band.current?.material as THREE.ShaderMaterial | undefined;
    if (m) m.uniforms.uTime.value += Math.min(dt, 0.1);
  });
  return <mesh ref={band} geometry={geometry} material={material} renderOrder={2} />;
}

/**
 * The sun, low in the east. Its shadow box follows the player, snapped to
 * whole steps so the shadows do not shimmer. The moon lends a little cool
 * light from the west.
 */
function Lights() {
  const light = useRef<THREE.DirectionalLight>(null);
  const target = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ camera }) => {
    const l = light.current;
    if (!l) return;
    const x = Math.round(camera.position.x / 4) * 4, z = Math.round(camera.position.z / 4) * 4;
    l.position.set(x + SUN_DIR.x * 90, SUN_DIR.y * 90 + 20, z + SUN_DIR.z * 90);
    target.position.set(x, 0, z);
    target.updateMatrixWorld();
  });
  return (
    <>
      <primitive object={target} />
      <hemisphereLight args={['#dff0ff', '#6f8f4a', 1.15]} />
      <directionalLight position={[MOON_DIR.x * 50, MOON_DIR.y * 50, MOON_DIR.z * 50]} color="#a9b8ff" intensity={0.35} />
      <directionalLight
        ref={light}
        target={target}
        color="#fff1da"
        intensity={2.3}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
        shadow-camera-left={-40}
        shadow-camera-right={40}
        shadow-camera-top={40}
        shadow-camera-bottom={-40}
        shadow-camera-near={1}
        shadow-camera-far={240}
      />
    </>
  );
}

export function Scenery() {
  const wear = useWornPaths();
  const ground = useGround();
  const material = useGroundMaterial(wear);
  useEffect(() => () => { ground.dispose(); material.dispose(); }, [ground, material]);

  return (
    <>
      <color attach="background" args={[FOG_COLOR]} />
      <fog attach="fog" args={[FOG_COLOR, 110, 520]} />
      <Sky />
      <Lights />
      <mesh geometry={ground} material={material} receiveShadow />
      <Sea />
      <Swash />
    </>
  );
}
