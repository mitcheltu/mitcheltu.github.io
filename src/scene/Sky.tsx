'use client';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * One sky, split down the middle: day in the east with the sun (the clouds are
 * meshes, in Mountains), night in the west with the moon, stars and an aurora,
 * and a band of dusk where they meet. Near the horizon it fades to the fog
 * colour, so the sea and the sky join without a seam.
 */

export const SUN_DIR = new THREE.Vector3(1, 0.42, 0.08).normalize();
export const MOON_DIR = new THREE.Vector3(-0.82, 0.56, 0.22).normalize();
export const FOG_COLOR = '#a9bfd8';

const vertex = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    // Rotation only: the dome is always centred on the eye, and sits on the far plane.
    vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
    gl_Position = p.xyww;
  }
`;

const fragment = /* glsl */ `
  uniform vec3 uSun;
  uniform vec3 uMoon;
  uniform vec3 uFog;
  uniform vec3 uDayTop;
  uniform vec3 uDayHorizon;
  uniform vec3 uNightTop;
  uniform vec3 uNightHorizon;
  uniform vec3 uDusk;
  uniform float uTime;
  varying vec3 vDir;

  float hash3(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash2(i), hash2(i + vec2(1, 0)), u.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), u.x), u.y);
  }

  void main() {
    vec3 d = normalize(vDir);
    float h = d.y, up = clamp(h, 0.0, 1.0);
    vec2 az = normalize(d.xz + vec2(1e-5));
    float side = dot(az, normalize(uSun.xz));
    float day = smoothstep(-0.42, 0.42, side), night = 1.0 - day;

    vec3 dayCol = mix(uDayHorizon, uDayTop, pow(up, 0.55));
    vec3 nightCol = mix(uNightHorizon, uNightTop, pow(up, 0.42));
    vec3 col = mix(nightCol, dayCol, day);

    // Dusk where the halves meet, warmest low down.
    float dusk = exp(-pow(side * 2.4, 2.0)) * exp(-up * 4.5);
    col = mix(col, uDusk, dusk * 0.6);

    // The sun: a hard disc and a soft glow.
    float sd = max(dot(d, uSun), 0.0);
    col += vec3(1.0, 0.92, 0.75) * (smoothstep(0.99925, 0.9996, sd) * 1.6 + pow(sd, 90.0) * 0.45 + pow(sd, 9.0) * 0.12);

    float dark = night * smoothstep(0.0, 0.12, h);

    // Stars: one per lucky cell, twinkling.
    vec3 sp = d * 240.0, cell = floor(sp);
    float lucky = hash3(cell);
    vec3 at = cell + vec3(hash3(cell + 1.3), hash3(cell + 2.7), hash3(cell + 4.1));
    float star = step(0.972, lucky) * smoothstep(0.32, 0.0, length(sp - at)) * (0.65 + 0.35 * sin(uTime * (1.5 + lucky * 3.0) + lucky * 80.0));
    col += vec3(0.9, 0.93, 1.0) * star * dark * 1.4;

    // The moon: a crescent with a halo.
    float md = max(dot(d, uMoon), 0.0);
    float disc = smoothstep(0.99935, 0.99955, md);
    vec3 bite = normalize(uMoon + vec3(0.016, 0.011, -0.004));
    float shadow = smoothstep(0.99935, 0.99955, max(dot(d, bite), 0.0));
    col = mix(col, vec3(0.96, 0.96, 0.9), disc * (1.0 - shadow * 0.88));
    col += vec3(0.62, 0.7, 1.0) * (pow(md, 900.0) * 0.35 + pow(md, 40.0) * 0.08) * night;

    // Aurora: curtains low over the night half, folding and drifting, bright at their lower hem.
    // Noise is sampled round the horizon circle (not by angle), so it has no seam.
    float A = 0.0;
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      vec2 ring = az * (2.2 + fi * 0.7) + vec2(fi * 5.3, uTime * 0.05);
      float fold = noise(ring) - 0.5 + (noise(ring * 2.7 + 9.0) - 0.5) * 0.5;
      float hem = 0.17 + fi * 0.08 + fold * 0.22;
      float y = h - hem;
      float band = smoothstep(-0.01, 0.025, y) * exp(-max(y, 0.0) * (5.0 + fi * 2.0));
      float rays = 0.4 + 0.6 * noise(az * 60.0 + vec2(fi * 13.0, uTime * 0.3));
      A += band * rays * (0.7 - fi * 0.18);
    }
    vec3 auroraCol = mix(vec3(0.15, 1.0, 0.55), vec3(0.6, 0.3, 1.0), smoothstep(0.22, 0.6, h));
    col += auroraCol * A * smoothstep(0.15, -0.55, side) * 0.72;

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    // Applied after the output transform, as three applies fog, so the two meet exactly.
    gl_FragColor.rgb = mix(uFog, gl_FragColor.rgb, smoothstep(-0.015, 0.1, h));
  }
`;

export function Sky() {
  const material = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uSun: { value: SUN_DIR.clone() },
      uMoon: { value: MOON_DIR.clone() },
      uFog: { value: new THREE.Color(FOG_COLOR) },
      uDayTop: { value: new THREE.Color('#3f9be6') },
      uDayHorizon: { value: new THREE.Color('#d6eefa') },
      uNightTop: { value: new THREE.Color('#05071a') },
      uNightHorizon: { value: new THREE.Color('#1d2758') },
      uDusk: { value: new THREE.Color('#ff9a6a') },
      uTime: { value: 0 },
    },
  }), []);
  const geometry = useMemo(() => new THREE.SphereGeometry(10, 48, 24), []);
  useEffect(() => () => { material.dispose(); geometry.dispose(); }, [material, geometry]);
  const dome = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    const m = dome.current?.material as THREE.ShaderMaterial | undefined;
    if (m) m.uniforms.uTime.value += Math.min(dt, 0.1);
  });
  return <mesh ref={dome} geometry={geometry} material={material} frustumCulled={false} renderOrder={-10} />;
}
