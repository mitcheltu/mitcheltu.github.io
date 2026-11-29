'use client';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  BEND_RADIUS, FINISH_X, LANE_WIDTH, LANES, SPRINT_Z, STADIUM, STAND_INNER, STAND_OUTER,
  STRAIGHT, TRACK_LENGTH, TRACK_OUTER, TRACK_START,
} from './stadiumLayout';
import { flat, seeded } from './lowPoly';
import { useExperience } from '@/state/experienceStore';
import { useDash } from '@/state/dashStore';

// The stadium behind the door: a standard 400 m track, eight lanes, the 100 m
// run west to east down the north straight from a start in the chute. Tiered
// stands all the way round, full of people who cheer harder the faster you go,
// floodlights that flicker, camera flashes in the crowd, LED boards round the
// barrier, and a scoreboard with the clock.

const HALF = STRAIGHT / 2;
const STEPS = { straight: 26, bend: 44 };

/**
 * A point at distance `d` out from the track's centre segment, at `s` in
 * [0, 4) round it: north straight, east bend, south straight, west bend.
 */
function around(s: number, d: number): [number, number] {
  const part = Math.min(3, Math.floor(s)), f = s - part;
  if (part === 0) return [STADIUM.x - HALF + f * STRAIGHT, STADIUM.z - d];
  if (part === 2) return [STADIUM.x + HALF - f * STRAIGHT, STADIUM.z + d];
  const theta = (part === 1 ? -Math.PI / 2 : Math.PI / 2) + f * Math.PI;
  return [STADIUM.x + (part === 1 ? HALF : -HALF) + d * Math.cos(theta), STADIUM.z + d * Math.sin(theta)];
}

/** Ring positions round the capsule, denser on the bends. */
const RING: number[] = (() => {
  const out: number[] = [];
  for (let part = 0; part < 4; part++) {
    const n = part % 2 ? STEPS.bend : STEPS.straight;
    for (let k = 0; k < n; k++) out.push(part + k / n);
  }
  out.push(4);
  return out;
})();

/**
 * Sweep a cross-section round the capsule. Each profile point is [distance
 * out, height]; each span between two points can have its own colour. UVs are
 * world X/Z (for stripes) or [path length, span] (for scrolling boards).
 */
function sweep(profile: [number, number][], colours?: THREE.ColorRepresentation[], uvMode: 'world' | 'path' = 'world'): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], uv: number[] = [];
  const c = new THREE.Color();
  for (let i = 0; i < RING.length - 1; i++) {
    for (let j = 0; j < profile.length - 1; j++) {
      const corners = [[RING[i], profile[j]], [RING[i + 1], profile[j]], [RING[i + 1], profile[j + 1]], [RING[i], profile[j + 1]]] as const;
      const pts = corners.map(([s, [d, y]]) => { const [x, z] = around(s, d); return [x, y, z, s, j] as const; });
      for (const k of [0, 1, 2, 0, 2, 3]) {
        const [x, y, z, s, jj] = pts[k];
        pos.push(x, y, z);
        uv.push(...(uvMode === 'world' ? [x - STADIUM.x, z - STADIUM.z] : [s, k === 2 || k === 3 ? jj + 1 : jj]));
        if (colours) c.set(colours[j % colours.length]).toArray(col, col.length);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (colours) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** The stands: a barrier, then rows of seats stepping up and back, then a back wall. */
const ROWS = 24, ROW_DEPTH = (STAND_OUTER - STAND_INNER - 1) / ROWS, ROW_RISE = 0.52, BARRIER = 1.25;
const seatY = (row: number) => BARRIER + 0.3 + row * ROW_RISE;
const seatD = (row: number) => STAND_INNER + 0.6 + row * ROW_DEPTH;

function standProfile(): { profile: [number, number][]; colours: string[] } {
  const profile: [number, number][] = [[STAND_INNER, 0], [STAND_INNER, BARRIER], [STAND_INNER + 0.6, BARRIER]];
  const colours = ['#e9e7df', '#d8d6ce'];
  for (let r = 0; r < ROWS; r++) {
    const d = seatD(r), y = seatY(r);
    profile.push([d, y], [d + ROW_DEPTH, y]);
    colours.push('#1f2328', r % 6 === 5 ? '#f1efe6' : r % 2 ? '#353b42' : '#2c3238');
  }
  const back = seatD(ROWS);
  profile.push([back, seatY(ROWS) + 3.4], [back + 0.6, seatY(ROWS) + 3.4], [back + 0.6, 0]);
  colours.push('#e9e7df', '#d8d6ce', '#bdbab2');
  return { profile, colours };
}

function useHype() {
  const hype = useRef(0.12);
  const finishedAt = useRef(0);
  useFrame((state, dt) => {
    const { phase } = useExperience.getState();
    const run = useDash.getState().run;
    let goal = phase === 'FOCUS_TRACK' ? 0.3 : 0.12;
    if (phase === 'FOCUS_TRACK' && run.status === 'running') goal = 0.45 + Math.min(1, run.speed / 11) * 0.55;
    if (run.status === 'finished') {
      if (!finishedAt.current) finishedAt.current = state.clock.elapsedTime;
      goal = state.clock.elapsedTime - finishedAt.current < 5 ? 1.2 : 0.4;
    } else finishedAt.current = 0;
    hype.current += (goal - hype.current) * (1 - Math.exp(-2.5 * Math.min(dt, 0.1)));
  });
  return hype;
}

/** Bob every instance by a phase taken from where it sits. */
function cheer(material: THREE.MeshStandardMaterial, uniforms: { uTime: { value: number }; uHype: { value: number } }, key: string) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uHype;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 seat = vec3(instanceMatrix[3]);
        float ph = fract(sin(dot(seat.xz, vec2(12.9898, 78.233))) * 43758.5453);
        float jump = abs(sin(uTime * (2.6 + ph * 3.2) + ph * 40.0));
        transformed.y += jump * (0.02 + 0.3 * uHype * step(0.35 - uHype * 0.3, ph));`);
  };
  material.customProgramCacheKey = () => key;
}

/** The crowd's clock and mood. There is one crowd, so these live at module scope. */
const CROWD = { uTime: { value: 0 }, uHype: { value: 0 } };

function Crowd({ hype }: { hype: React.RefObject<number> }) {
  const { body, head, bodyMat, headMat, seats } = useMemo(() => {
    const r = seeded(404);
    const shirts = ['#f1efe6', '#d9736a', '#5aa85f', '#3f9be6', '#ffd23b', '#f1efe6', '#2c3238', '#ff9a6a', '#a17fd6'];
    const skins = ['#f1c9a5', '#d9a47a', '#a86f4c', '#7a4c33', '#ffe0c4'];
    const seats: { x: number; y: number; z: number; turn: number; shirt: string; skin: string; s: number }[] = [];
    for (let row = 0; row < ROWS; row++) {
      for (let i = 0; i < RING.length - 1; i++) {
        const per = 3;
        for (let k = 0; k < per; k++) {
          if (r() < 0.3) continue;
          const sPos = RING[i] + ((RING[i + 1] - RING[i]) * (k + 0.5 + (r() - 0.5) * 0.3)) / per;
          const [x, z] = around(sPos, seatD(row) + ROW_DEPTH * 0.45);
          const [cx, cz] = around(sPos, 0);
          seats.push({ x, y: seatY(row), z, turn: Math.atan2(cx - x, cz - z), shirt: shirts[(r() * shirts.length) | 0], skin: skins[(r() * skins.length) | 0], s: 0.9 + r() * 0.25 });
        }
      }
    }
    const body = new THREE.CylinderGeometry(0.2, 0.25, 0.72, 5).translate(0, 0.36, 0);
    const head = new THREE.IcosahedronGeometry(0.15, 0).translate(0, 0.88, 0);
    const bodyMat = flat('#ffffff'), headMat = flat('#ffffff');
    // Bodies and heads bob together, on one set of uniforms.
    cheer(bodyMat, CROWD, 'crowd-body');
    cheer(headMat, CROWD, 'crowd-head');
    return { body, head, bodyMat, headMat, seats };
  }, []);
  const bodies = useRef<THREE.InstancedMesh>(null);
  const heads = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = new THREE.Object3D(), c = new THREE.Color();
    seats.forEach((p, i) => {
      m.position.set(p.x, p.y, p.z);
      m.rotation.set(0, p.turn, 0);
      m.scale.setScalar(p.s);
      m.updateMatrix();
      bodies.current?.setMatrixAt(i, m.matrix);
      heads.current?.setMatrixAt(i, m.matrix);
      bodies.current?.setColorAt(i, c.set(p.shirt));
      heads.current?.setColorAt(i, c.set(p.skin));
    });
    for (const mesh of [bodies.current, heads.current]) {
      if (!mesh) continue;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }, [seats]);
  useEffect(() => () => { body.dispose(); head.dispose(); bodyMat.dispose(); headMat.dispose(); }, [body, head, bodyMat, headMat]);
  useFrame((_, dt) => {
    CROWD.uTime.value += Math.min(dt, 0.1);
    CROWD.uHype.value = hype.current;
  });
  return (
    <>
      <instancedMesh ref={bodies} args={[body, bodyMat, seats.length]} />
      <instancedMesh ref={heads} args={[head, headMat, seats.length]} />
    </>
  );
}

/** Camera flashes popping all over the stands, more of them when the crowd is up. */
function Flashes({ hype }: { hype: React.RefObject<number> }) {
  const points = useRef<THREE.Points>(null);
  const { geometry, material } = useMemo(() => {
    const r = seeded(77), pos: number[] = [], seed: number[] = [];
    for (let k = 0; k < 900; k++) {
      const row = (r() * ROWS) | 0, [x, z] = around(r() * 4, seatD(row) + ROW_DEPTH * 0.3);
      pos.push(x, seatY(row) + 1 + r() * 0.3, z);
      seed.push(r());
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geometry.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1));
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uHype: { value: 0 } },
      vertexShader: /* glsl */ `
        attribute float aSeed;
        uniform float uTime, uHype;
        varying float vOn;
        void main() {
          float rate = 0.15 + uHype * 0.9;
          float p = fract(uTime * rate * (0.6 + aSeed) + aSeed * 13.0);
          vOn = step(p, 0.05 + uHype * 0.04) * (1.0 - p / (0.05 + uHype * 0.04));
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = vOn * 260.0 / -mv.z;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vOn;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          gl_FragColor = vec4(vec3(1.0), smoothstep(0.5, 0.0, d) * vOn);
        }
      `,
    });
    return { geometry, material };
  }, []);
  useEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);
  useFrame((_, dt) => {
    const u = ((points.current?.material as THREE.ShaderMaterial | undefined)?.uniforms) as { uTime: { value: number }; uHype: { value: number } } | undefined;
    if (!u) return;
    u.uTime.value += Math.min(dt, 0.1);
    u.uHype.value = hype.current;
  });
  return <points ref={points} geometry={geometry} material={material} frustumCulled={false} />;
}

/** LED boards along the barrier: bands of colour sweeping round, strobing when the crowd goes up. */
function Boards({ hype }: { hype: React.RefObject<number> }) {
  const boards = useRef<THREE.Mesh>(null);
  const { geometry, material } = useMemo(() => {
    const geometry = sweep([[STAND_INNER - 0.03, 0.15], [STAND_INNER - 0.03, BARRIER - 0.1]], undefined, 'path');
    const material = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uHype: { value: 0 } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uTime, uHype;
        varying vec2 vUv;
        void main() {
          float x = vUv.x * 60.0 - uTime * (1.2 + uHype * 4.0);
          float cellX = fract(x), band = floor(x);
          // Hexagon-ish pixels: alternate rows offset.
          float px = step(0.18, fract(vUv.x * 900.0)) * step(0.2, fract(vUv.y * 9.0));
          vec3 a = vec3(0.49, 0.88, 0.54), b = vec3(1.0), c = vec3(0.85, 0.45, 0.42);
          vec3 col = mod(band, 3.0) < 1.0 ? a : mod(band, 3.0) < 2.0 ? b : c;
          float lit = smoothstep(0.0, 0.2, cellX) * smoothstep(1.0, 0.7, cellX);
          float strobe = 1.0 - uHype * 0.5 * step(0.5, fract(uTime * 6.0));
          gl_FragColor = vec4(col * lit * px * (0.5 + uHype) * strobe + vec3(0.02), 1.0);
          #include <colorspace_fragment>
        }
      `,
    });
    return { geometry, material };
  }, []);
  useEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);
  useFrame((_, dt) => {
    const u = ((boards.current?.material as THREE.ShaderMaterial | undefined)?.uniforms) as { uTime: { value: number }; uHype: { value: number } } | undefined;
    if (!u) return;
    u.uTime.value += Math.min(dt, 0.1);
    u.uHype.value = hype.current;
  });
  return <mesh ref={boards} geometry={geometry} material={material} />;
}

/** Floodlight towers at the four corners, their panels flickering on the beat of the crowd. */
function Floodlights({ hype }: { hype: React.RefObject<number> }) {
  const metal = useMemo(() => flat('#d8d6ce'), []);
  const lamp = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff6dc', emissiveIntensity: 1.4 }), []);
  useEffect(() => () => { metal.dispose(); lamp.dispose(); }, [metal, lamp]);
  // Every panel shares one material; dim it through any one of them.
  const panel = useRef<THREE.Mesh>(null);
  const towers = useMemo(() => [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sz]) => {
    const [x, z] = around(sx > 0 ? (sz < 0 ? 1.25 : 1.75) : (sz > 0 ? 3.25 : 3.75), STAND_OUTER + 3);
    return { x, z, turn: Math.atan2(STADIUM.x - x, STADIUM.z - z) };
  }), []);
  useFrame((state) => {
    const m = panel.current?.material as THREE.MeshStandardMaterial | undefined;
    if (!m) return;
    const t = state.clock.elapsedTime, h = hype.current;
    const flicker = h > 0.5 ? (Math.sin(t * 22) > 0.2 ? 1 : 0.35) : 1;
    m.emissiveIntensity = (1.2 + h * 1.5) * flicker;
  });
  return (
    <group>
      {towers.map((tw, i) => (
        <group key={i} position={[tw.x, 0, tw.z]} rotation={[0, tw.turn, 0]}>
          <mesh material={metal} position={[0, 17, 0]} castShadow><boxGeometry args={[0.8, 34, 0.8]} /></mesh>
          <group position={[0, 34.5, 0.6]} rotation={[-0.45, 0, 0]}>
            <mesh material={metal}><boxGeometry args={[7.2, 3.6, 0.4]} /></mesh>
            {Array.from({ length: 12 }, (_, k) => (
              <mesh key={k} ref={i === 0 && k === 0 ? panel : undefined} material={lamp} position={[-2.7 + (k % 4) * 1.8, -1.05 + Math.floor(k / 4) * 1.05, 0.22]}>
                <boxGeometry args={[1.4, 0.8, 0.08]} />
              </mesh>
            ))}
          </group>
        </group>
      ))}
    </group>
  );
}

/** The scoreboard over the east bend: the event and the clock. */
function Scoreboard() {
  const { canvas, texture } = useMemo(() => {
    const canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
    if (canvas) { canvas.width = 512; canvas.height = 192; }
    const texture = canvas ? new THREE.CanvasTexture(canvas) : null;
    if (texture) texture.colorSpace = THREE.SRGBColorSpace;
    return { canvas, texture };
  }, []);
  const last = useRef('');
  const face = useRef<THREE.Mesh>(null);
  useEffect(() => () => texture?.dispose(), [texture]);
  useFrame(() => {
    const map = (face.current?.material as THREE.MeshBasicMaterial | undefined)?.map;
    const board = map?.image as HTMLCanvasElement | undefined;
    if (!map || !board) return;
    const run = useDash.getState().run;
    const time = run.status === 'finished' ? run.elapsed : run.status === 'running' ? (run.updatedAt - run.startedAt) / 1000 : 0;
    const label = time.toFixed(2);
    if (label === last.current) return;
    last.current = label;
    const g = board.getContext('2d');
    if (!g) return;
    g.fillStyle = '#0a0a0a';
    g.fillRect(0, 0, 512, 192);
    g.fillStyle = '#7ee08a';
    g.font = 'bold 40px monospace';
    g.fillText('100M', 28, 56);
    g.fillStyle = run.status === 'finished' ? '#7ee08a' : '#ffffff';
    g.font = 'bold 104px monospace';
    g.fillText(label, 28, 168);
    map.needsUpdate = true;
  });
  const [x, z] = around(1.5, STAND_OUTER + 2);
  return (
    <group position={[x, 0, z]} rotation={[0, -Math.PI / 2, 0]}>
      <mesh position={[0, 12, 0]}><boxGeometry args={[1, 24, 1]} /><meshStandardMaterial color="#2c3238" flatShading /></mesh>
      <mesh position={[0, 26, 0.6]}><boxGeometry args={[16, 6.5, 0.5]} /><meshStandardMaterial color="#1b1d1f" flatShading /></mesh>
      {canvas && texture && <mesh ref={face} position={[0, 26, 0.87]}><planeGeometry args={[15, 5.6]} /><meshBasicMaterial map={texture} toneMapped={false} /></mesh>}
    </group>
  );
}

export function Stadium() {
  const hype = useHype();
  const phase = useExperience((s) => s.phase);
  const tick = useDash((s) => s.tick);
  // The run advances here, so the simulation keeps step with the frames that draw it.
  useFrame(() => {
    if (phase === 'FOCUS_TRACK' && useDash.getState().run.status === 'running') tick();
  });

  const parts = useMemo(() => {
    const stripes = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255, 226, 236, 222, 255]), 2, 1);
    stripes.wrapS = stripes.wrapT = THREE.RepeatWrapping;
    stripes.magFilter = THREE.NearestFilter;
    stripes.repeat.set(1 / 12, 1);
    stripes.colorSpace = THREE.SRGBColorSpace;
    stripes.needsUpdate = true;
    const infield = sweep([[0, 0], [BEND_RADIUS, 0]]);
    const track = sweep([[BEND_RADIUS - 0.05, 0.01], [TRACK_OUTER + 0.05, 0.01]]);
    const apron = sweep([[TRACK_OUTER + 0.05, 0], [STAND_INNER, 0]]);
    // Lane lines round the oval, and straight on through the chute for the 100 m start.
    const lines = mergeGeometries([
      ...Array.from({ length: LANES + 1 }, (_, k) => sweep([[BEND_RADIUS + k * LANE_WIDTH - 0.025, 0.02], [BEND_RADIUS + k * LANE_WIDTH + 0.025, 0.02]])),
      ...Array.from({ length: LANES + 1 }, (_, k) => {
        const len = STADIUM.x - HALF - TRACK_START.x + 0.5;
        return new THREE.BoxGeometry(len, 0.01, 0.05).translate(TRACK_START.x + len / 2 - 0.5, 0.02, STADIUM.z - (BEND_RADIUS + k * LANE_WIDTH)).toNonIndexed();
      }),
    ])!;
    const { profile, colours } = standProfile();
    const stands = sweep(profile, colours);
    return {
      stripes, infield, track, apron, lines, stands,
      grass: new THREE.MeshStandardMaterial({ color: '#79b85a', map: stripes, roughness: 1, flatShading: true }),
      red: flat('#c0563f', { roughness: 1 }),
      apronMat: flat('#4f7a52', { roughness: 1 }),
      white: flat('#f6f4ec', { roughness: 1 }),
      seats: flat('#ffffff', { vertexColors: true }),
    };
  }, []);
  useEffect(() => () => {
    parts.stripes.dispose();
    for (const g of [parts.infield, parts.track, parts.apron, parts.lines, parts.stands]) g.dispose();
    for (const m of [parts.grass, parts.red, parts.apronMat, parts.white, parts.seats]) m.dispose();
  }, [parts]);

  const across = LANES * LANE_WIDTH;
  const lineZ = STADIUM.z - BEND_RADIUS - across / 2;

  return (
    <group data-stadium>
      <mesh geometry={parts.infield} material={parts.grass} receiveShadow />
      <mesh geometry={parts.track} material={parts.red} receiveShadow />
      <mesh geometry={parts.apron} material={parts.apronMat} receiveShadow />
      <mesh geometry={parts.lines} material={parts.white} />
      {/* Start and finish lines across all eight lanes. */}
      {[TRACK_START.x, FINISH_X].map((x) => (
        <mesh key={x} material={parts.white} position={[x, 0.025, lineZ]}><boxGeometry args={[0.08, 0.01, across]} /></mesh>
      ))}
      {/* Starting blocks in lane 4. */}
      <mesh position={[TRACK_START.x + 0.35, 0.08, SPRINT_Z]} material={parts.white} castShadow><boxGeometry args={[0.5, 0.14, 0.42]} /></mesh>
      {/* Finish posts. */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[FINISH_X, 1.1, lineZ + s * (across / 2 + 0.4)]} castShadow><boxGeometry args={[0.12, 2.2, 0.12]} /><meshStandardMaterial color="#f1efe6" /></mesh>
      ))}
      <mesh geometry={parts.stands} material={parts.seats} receiveShadow />
      <Boards hype={hype} />
      <Crowd hype={hype} />
      <Flashes hype={hype} />
      <Floodlights hype={hype} />
      <Scoreboard />
      {/* Distance markers every 10 m down the sprint lane. */}
      {Array.from({ length: TRACK_LENGTH / 10 - 1 }, (_, k) => (
        <mesh key={k} material={parts.white} position={[TRACK_START.x + (k + 1) * 10, 0.022, SPRINT_Z - LANE_WIDTH / 2 + 0.12]}><boxGeometry args={[0.5, 0.01, 0.06]} /></mesh>
      ))}
    </group>
  );
}
