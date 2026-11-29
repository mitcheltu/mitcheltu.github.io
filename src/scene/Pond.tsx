'use client';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useExperience } from '@/state/experienceStore';
import { POND, POND_RADIUS } from './worldLayout';
import { groundHeight } from './player/terrain';
import { FLIGHT_SECONDS, useFishing } from '@/state/fishingStore';
import { BITE_WINDOW, type Fish } from './fishing';
import { flat } from './lowPoly';

// A low-poly pond in the west of the island, ringed with stones (ForestFloor)
// and with a little wooden dock. Walk up and press E to fish (the rules are in
// fishing.ts, the sequence in fishingStore).
//
// Everything here follows the game state each frame rather than re-rendering:
// a rod that bends with the line's tension, a line that sags when slack and
// pulls straight when tight, a bobber that twitches on a nibble and plunges on
// a bite, fish shadows wandering under the surface (one comes to the bait),
// ripples, splashes, and the catch itself hanging off the line.

const WATER_LIFT = 0.05;
const WATER_R = POND_RADIUS;
const ROD_LENGTH = 2.3;
const SEGMENTS = 8;
/** Where the rod's butt is held: just below and right of the eye at the pond (cameraPoses POND_POSE). */
const BUTT = new THREE.Vector3(0.55, 1.62, 3.7);
/** Where a cast lands: from just off the near bank (distance 0) to the far side, clear of the dock. */
const NEAR = new THREE.Vector3(-0.3, 0, 2.15);
const FAR = new THREE.Vector3(-1.6, 0, -1.55);
const SURFACE = 0.012;
/** Where a landed fish is swung in to hang, in front of the eye and a little below it. */
const SHOW = new THREE.Vector3(0.1, 1.75, 2.75);

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (a: number, b: number, rate: number, dt: number) => a + (b - a) * (1 - Math.exp(-rate * dt));

/** Planks out over the water on the north side, away from where you stand to fish. */
function Dock() {
  return (
    <group position={[0, 0, -(WATER_R + 1.4)]}>
      {Array.from({ length: 7 }, (_, k) => (
        <mesh key={k} position={[0, 0.32, k * 0.58]} castShadow receiveShadow>
          <boxGeometry args={[1.8, 0.12, 0.5]} />
          <meshStandardMaterial color="#b07a4c" flatShading roughness={0.9} />
        </mesh>
      ))}
      {[[-0.8, 0.6], [0.8, 0.6], [-0.8, 3.2], [0.8, 3.2]].map(([x, z], k) => (
        <mesh key={k} position={[x, 0.1, z]} castShadow>
          <cylinderGeometry args={[0.1, 0.1, 0.9, 6]} />
          <meshStandardMaterial color="#7a5236" flatShading roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * A fish, one unit long, head at +X: a faceted body, a forked tail, a dorsal
 * fin, eyes. Coloured per species.
 */
function FishModel({ fish, tailRef }: { fish: Fish; tailRef: React.RefObject<THREE.Group | null> }) {
  const mats = useMemo(() => ({
    body: flat(fish.species.color, { roughness: 0.55, metalness: fish.species.id === 'koi' ? 0.35 : 0.05 }),
    fin: flat(fish.species.fin, { roughness: 0.7, side: THREE.DoubleSide }),
    eye: flat('#111111'),
  }), [fish.species]);
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);
  return (
    <group>
      <mesh material={mats.body} scale={[0.5, 0.2, 0.11]} castShadow><icosahedronGeometry args={[1, 1]} /></mesh>
      {/* Belly a shade lighter, so the side reads as a fish not a lozenge. */}
      <mesh material={mats.body} position={[0.32, 0.02, 0]} scale={[0.22, 0.14, 0.09]}><icosahedronGeometry args={[1, 1]} /></mesh>
      <group ref={tailRef} position={[-0.46, 0, 0]}>
        {[1, -1].map((s) => (
          <mesh key={s} material={mats.fin} position={[-0.12, s * 0.07, 0]} rotation={[0, 0, s * 0.55]} scale={[1, 1, 0.12]}>
            <coneGeometry args={[0.06, 0.26, 4]} />
          </mesh>
        ))}
      </group>
      <mesh material={mats.fin} position={[0.0, 0.2, 0]} rotation={[0, 0, -0.5]} scale={[1, 1, 0.12]}><coneGeometry args={[0.1, 0.22, 4]} /></mesh>
      <mesh material={mats.fin} position={[0.08, -0.17, 0]} rotation={[0, 0, Math.PI + 0.6]} scale={[1, 1, 0.12]}><coneGeometry args={[0.05, 0.12, 4]} /></mesh>
      {[1, -1].map((s) => <mesh key={s} material={mats.eye} position={[0.37, 0.05, s * 0.07]}><sphereGeometry args={[0.028, 6, 4]} /></mesh>)}
    </group>
  );
}

/** The rod: cork grip, reel, a graphite blank in segments that bend toward the line, a white tip. */
function useRodParts() {
  return useMemo(() => {
    const cork = flat('#c8a27a', { roughness: 1 });
    const blank = flat('#1b1d1f', { roughness: 0.5, metalness: 0.2 });
    const tip = flat('#f1efe6');
    const reel = flat('#8a8f94', { metalness: 0.5, roughness: 0.4 });
    const seg = ROD_LENGTH / SEGMENTS;
    const pieces = Array.from({ length: SEGMENTS }, (_, i) => {
      const r0 = lerp(0.03, 0.008, i / SEGMENTS), r1 = lerp(0.03, 0.008, (i + 1) / SEGMENTS);
      return new THREE.CylinderGeometry(r1, r0, seg, 6).translate(0, seg / 2, 0);
    });
    return { cork, blank, tip, reel, seg, pieces };
  }, []);
}

interface Drop { m: THREE.Mesh; v: THREE.Vector3; life: number }

export function Pond() {
  const phase = useExperience((s) => s.phase);
  const status = useFishing((s) => s.status);
  const fish = useFishing((s) => s.fish);
  const focused = phase === 'FOCUS_POND';
  const rodOut = focused && status !== 'idle';

  const rod = useRodParts();
  useEffect(() => () => { rod.pieces.forEach((g) => g.dispose()); [rod.cork, rod.blank, rod.tip, rod.reel].forEach((m) => m.dispose()); }, [rod]);

  const pond = useRef<THREE.Group>(null);
  const rodRoot = useRef<THREE.Group>(null);
  const joints = useRef<(THREE.Group | null)[]>([]);
  const tipMark = useRef<THREE.Object3D>(null);
  const bobber = useRef<THREE.Group>(null);
  const line = useRef<THREE.Line>(null);
  const hanging = useRef<THREE.Group>(null);
  const tail = useRef<THREE.Group>(null);
  const shadows = useRef<(THREE.Mesh | null)[]>([]);
  const ripples = useRef<(THREE.Mesh | null)[]>([]);
  const drops = useRef<(THREE.Mesh | null)[]>([]);

  // Per-frame working state, never rendered from.
  const sim = useRef({
    elevation: 0.65, bend: 0, aim: 0, prev: 'idle' as string, tugs: 0, nibbleSeen: -1, biteSeen: false,
    splashClock: 0, rippleNext: 0, dropState: [] as Drop[], ripple: [] as { age: number; x: number; z: number; big: number }[],
    swim: Array.from({ length: 4 }, (_, i) => ({ x: Math.cos(i * 1.7) * 1.4, z: Math.sin(i * 1.7) * 1.4, a: i * 1.3, s: 0.35 + i * 0.07 })),
  });

  // A plain THREE.Line (JSX <line> would be the SVG element), updated through its ref.
  const lineObject = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(25 * 3), 3));
    const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: '#f4f4f4', transparent: true, opacity: 0.85 }));
    l.visible = false;
    l.frustumCulled = false;
    return l;
  }, []);
  useEffect(() => () => { lineObject.geometry.dispose(); (lineObject.material as THREE.Material).dispose(); }, [lineObject]);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const s = sim.current;
    const fs = useFishing.getState();
    const atPond = useExperience.getState().phase === 'FOCUS_POND';
    if (atPond) fs.tick(dt);
    const t = state.clock.elapsedTime;
    const st = fs.status;
    const landing = new THREE.Vector3().lerpVectors(NEAR, FAR, fs.distance);
    const wait = st === 'waiting' ? fs.clock - fs.since : 0;
    const plan = fs.plan;
    const nibbling = !!plan && st === 'waiting' && plan.nibbles.some((n) => wait >= n && wait <= n + 0.35);
    const biting = !!plan && st === 'waiting' && wait >= plan.bite && wait <= plan.bite + BITE_WINDOW;
    const fight = fs.fight;
    const surging = st === 'hooked' && !!fight && fight.surge > 0;

    // Where the hooked fish is: pulled in from where it bit toward the bank, thrashing side to side.
    const hooked = new THREE.Vector3();
    if (fight) {
      hooked.lerpVectors(new THREE.Vector3(0.1, 0, 2.45), landing, Math.min(1, fight.distance));
      hooked.x += Math.sin(t * (surging ? 9 : 3.2)) * (surging ? 0.35 : 0.15);
      hooked.z += Math.cos(t * 2.3) * 0.12;
    }

    // ---- the rod: aimed at the line, raised to fight, drawn back to cast, bent by the pull
    const aimAt = st === 'hooked' ? hooked : st === 'caught' ? SHOW : landing;
    s.aim = ease(s.aim, Math.atan2(-(aimAt.x - BUTT.x), -(aimAt.z - BUTT.z)), 6, dt);
    let elevation = 0.62, bend = 0.06;
    if (st === 'winding') { elevation = lerp(0.9, 1.75, Math.min(1, (fs.clock - fs.since) / 0.35)); bend = 0.18; }
    else if (st === 'flying') { elevation = 0.42; bend = -0.1; }
    else if (st === 'waiting') { elevation = 0.55; bend = biting ? 0.35 : nibbling ? 0.16 : 0.08; }
    else if (st === 'hooked' && fight) { elevation = 0.95; bend = 0.15 + fight.tension * 0.95 + (surging ? Math.sin(t * 30) * 0.05 : 0); }
    else if (st === 'caught') { elevation = 0.78; bend = 0.32; }
    s.elevation = ease(s.elevation, elevation, st === 'flying' ? 14 : 7, dt);
    s.bend = ease(s.bend, bend, 10, dt);
    const root = rodRoot.current;
    if (root) {
      root.visible = atPond && st !== 'idle';
      root.rotation.set(-(Math.PI / 2 - s.elevation), s.aim, 0, 'YXZ');
    }
    joints.current.forEach((j) => { if (j) j.rotation.x = -s.bend / SEGMENTS; });

    // ---- tip, in pond space
    const tip = new THREE.Vector3();
    if (tipMark.current && pond.current) {
      tipMark.current.getWorldPosition(tip);
      pond.current.worldToLocal(tip);
    }

    // ---- the bobber and the end of the line
    const end = new THREE.Vector3();
    let sag = 0.35;
    if (st === 'flying') {
      const u = Math.min(1, (fs.clock - fs.since) / FLIGHT_SECONDS);
      end.lerpVectors(tip, landing, u);
      end.y = lerp(tip.y, SURFACE, u) + Math.sin(u * Math.PI) * (0.8 + fs.distance);
      sag = 0.08;
    } else if (st === 'waiting' || (st === 'lost' && fs.lost === 'spooked')) {
      end.copy(landing);
      end.y = SURFACE + 0.02 + Math.sin(t * 2.2) * 0.012 - (nibbling ? 0.05 : 0) - (biting ? 0.16 : 0);
      sag = biting ? 0.12 : 0.3;
    } else if (st === 'hooked' && fight) {
      end.copy(hooked);
      end.y = SURFACE - 0.04;
      sag = Math.max(0.02, (1 - fight.tension) * 0.55);
    } else {
      end.copy(tip).add(new THREE.Vector3(Math.sin(t * 1.3) * 0.03, -0.45, 0));
      sag = 0;
    }
    const b = bobber.current;
    if (b) {
      b.visible = atPond && st !== 'idle' && st !== 'caught';
      b.position.copy(end);
    }

    // ---- the line: tip to bobber, sagging by slack
    const l = line.current;
    if (l) {
      l.visible = atPond && st !== 'idle';
      const to = st === 'caught' ? SHOW : end;
      const mid = tip.clone().lerp(to, 0.5);
      mid.y -= sag;
      const p = l.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i <= 24; i++) {
        const u = i / 24, a = (1 - u) * (1 - u), m = 2 * u * (1 - u), c = u * u;
        p.setXYZ(i, a * tip.x + m * mid.x + c * to.x, a * tip.y + m * mid.y + c * to.y, a * tip.z + m * mid.z + c * to.z);
      }
      p.needsUpdate = true;
    }

    // ---- the catch, hanging head-up off the line and flapping
    const h = hanging.current;
    if (h && fs.fish) {
      const len = 0.3 + fs.fish.fraction * 0.8;
      h.visible = atPond && st === 'caught';
      h.position.copy(SHOW).add(new THREE.Vector3(Math.sin(t * 1.4) * 0.04, -len / 2, 0));
      h.scale.setScalar(len);
      h.rotation.set(Math.sin(t * 2.1) * 0.15, t * 0.9 + Math.sin(t * 7) * 0.25, Math.PI / 2 + Math.sin(t * 9) * 0.12);
      if (tail.current) tail.current.rotation.y = Math.sin(t * 14) * 0.5;
    }

    // ---- events: ripples and splashes
    const spawnRipple = (x: number, z: number, big = 1) => s.ripple.push({ age: 0, x, z, big });
    const splash = (at: THREE.Vector3, n: number, power = 1) => {
      for (let k = 0; k < n; k++) {
        const m = drops.current.find((d) => d && !d.visible);
        if (!m) break;
        m.visible = true;
        m.position.set(at.x, SURFACE + 0.02, at.z);
        const a = Math.random() * Math.PI * 2, sp = (0.4 + Math.random() * 0.8) * power;
        s.dropState.push({ m, v: new THREE.Vector3(Math.cos(a) * sp, (1.2 + Math.random() * 1.4) * power, Math.sin(a) * sp), life: 1 });
      }
    };
    if (s.prev === 'flying' && st === 'waiting') { spawnRipple(landing.x, landing.z, 1.3); splash(landing, 8); }
    if (st === 'waiting' && plan) {
      const k = plan.nibbles.findIndex((n) => wait >= n && wait <= n + 0.1);
      if (k >= 0 && k !== s.nibbleSeen) { s.nibbleSeen = k; spawnRipple(landing.x, landing.z, 0.6); }
      if (biting && !s.biteSeen) { s.biteSeen = true; spawnRipple(landing.x, landing.z, 1.4); splash(landing, 6, 0.8); }
    } else { s.nibbleSeen = -1; s.biteSeen = false; }
    if (fs.tugs !== s.tugs) { s.tugs = fs.tugs; spawnRipple(end.x, end.z, 0.5); }
    if (s.prev === 'waiting' && st === 'hooked') splash(end, 10, 1.1);
    if (surging) {
      s.splashClock -= dt;
      if (s.splashClock <= 0) { s.splashClock = 0.09; splash(hooked, 2, 0.9); }
      s.rippleNext -= dt;
      if (s.rippleNext <= 0) { s.rippleNext = 0.4; spawnRipple(hooked.x, hooked.z, 0.8); }
    }
    if (s.prev === 'hooked' && st === 'caught') splash(new THREE.Vector3(0.1, 0, 2.45), 12, 1.2);
    if (s.prev === 'hooked' && st === 'lost') spawnRipple(hooked.x, hooked.z, 1.6);
    s.prev = st;

    s.dropState = s.dropState.filter((d) => {
      d.life -= dt;
      d.v.y -= 9 * dt;
      d.m.position.addScaledVector(d.v, dt);
      if (d.life <= 0 || d.m.position.y < SURFACE - 0.05) { d.m.visible = false; return false; }
      return true;
    });
    s.ripple = s.ripple.filter((r) => (r.age += dt) < 1.4).slice(-ripples.current.length);
    ripples.current.forEach((m, i) => {
      if (!m) return;
      const r = s.ripple[i];
      m.visible = !!r;
      if (!r) return;
      m.position.set(r.x, SURFACE + 0.004, r.z);
      m.scale.setScalar((0.1 + r.age * 0.6) * r.big);
      (m.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - r.age / 1.4);
    });

    // ---- fish shadows: wandering, one comes to the bait, the hooked one is on the line
    s.swim.forEach((f, i) => {
      const m = shadows.current[i];
      if (!m) return;
      const toBait = i === 0 && st === 'waiting' && !!plan && wait > (plan.nibbles[0] ?? plan.bite) - 1.4;
      if (toBait) {
        // Circle in, then hold nose-on at the bait, pecking on each nibble.
        const dx = landing.x - f.x, dz = landing.z - f.z, d = Math.hypot(dx, dz);
        f.a = Math.atan2(dz, dx);
        const stop = nibbling || biting ? 0.08 : 0.28;
        if (d > stop) { f.x += (dx / d) * Math.min(d - stop, dt * 0.7); f.z += (dz / d) * Math.min(d - stop, dt * 0.7); }
      } else {
        f.a += (Math.sin(t * 0.5 + i * 2.1) * 0.9) * dt;
        f.x += Math.cos(f.a) * f.s * dt;
        f.z += Math.sin(f.a) * f.s * dt;
        const r = Math.hypot(f.x, f.z);
        if (r > 2.2) { f.a = Math.atan2(-f.z, -f.x) + Math.sin(t + i) * 0.4; f.x *= 2.2 / r; f.z *= 2.2 / r; }
      }
      const onLine = i === 0 && (st === 'hooked' || st === 'caught' || (st === 'lost' && fs.lost !== 'spooked' && fs.lost !== 'flop'));
      m.visible = rodOut ? !onLine : true;
      if (i === 0 && st === 'hooked') { m.visible = true; f.x = hooked.x; f.z = hooked.z; f.a = Math.sin(t * 6) * 1.2 + Math.PI / 2; }
      m.position.set(f.x, SURFACE, f.z);
      m.rotation.set(-Math.PI / 2, 0, -f.a);
      m.scale.set(0.34 + i * 0.05, 0.11, 1);
    });
  });

  const dropGeometry = useMemo(() => new THREE.IcosahedronGeometry(0.025, 0), []);
  const dropMaterial = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffffff' }), []);
  const rippleGeometry = useMemo(() => new THREE.RingGeometry(0.92, 1, 28).rotateX(-Math.PI / 2), []);
  const shadowGeometry = useMemo(() => new THREE.CircleGeometry(1, 10), []);
  const shadowMaterial = useMemo(() => new THREE.MeshBasicMaterial({ color: '#0d3b4a', transparent: true, opacity: 0.32, depthWrite: false }), []);
  useEffect(() => () => { dropGeometry.dispose(); dropMaterial.dispose(); rippleGeometry.dispose(); shadowGeometry.dispose(); shadowMaterial.dispose(); }, [dropGeometry, dropMaterial, rippleGeometry, shadowGeometry, shadowMaterial]);

  // The rod's segments nest, each bending a little more than the last.
  let chain: React.ReactNode = <object3D ref={tipMark} position={[0, rod.seg, 0]} />;
  for (let i = SEGMENTS - 1; i >= 0; i--) {
    chain = (
      <group ref={(g) => { joints.current[i] = g; }} position={[0, i === 0 ? 0 : rod.seg, 0]}>
        <mesh geometry={rod.pieces[i]} material={i === 0 ? rod.cork : i === SEGMENTS - 1 ? rod.tip : rod.blank} castShadow />
        {chain}
      </group>
    );
  }

  return (
    <group ref={pond} position={[POND.x, groundHeight(POND.x, POND.z) + WATER_LIFT, POND.z]}>
      {/* pale shallows at the edge */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <circleGeometry args={[WATER_R + 0.15, 12]} />
        <meshStandardMaterial color="#a9e6ef" flatShading roughness={0.5} />
      </mesh>
      {/* the water — entered by walking up and pressing E */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]} receiveShadow>
        <circleGeometry args={[WATER_R * 0.86, 12]} />
        <meshStandardMaterial color="#5fc2dc" flatShading roughness={0.3} metalness={0.05} />
      </mesh>
      <Dock />

      {Array.from({ length: 4 }, (_, i) => <mesh key={i} ref={(m) => { shadows.current[i] = m; }} geometry={shadowGeometry} material={shadowMaterial} renderOrder={1} />)}
      {Array.from({ length: 6 }, (_, i) => (
        <mesh key={i} ref={(m) => { ripples.current[i] = m; }} geometry={rippleGeometry} visible={false} renderOrder={2}>
          <meshBasicMaterial color="#e8f8ff" transparent opacity={0.5} depthWrite={false} />
        </mesh>
      ))}
      {Array.from({ length: 24 }, (_, i) => <mesh key={i} ref={(m) => { drops.current[i] = m; }} geometry={dropGeometry} material={dropMaterial} visible={false} />)}

      <group ref={rodRoot} position={BUTT.toArray()} visible={false}>
        <mesh material={rod.reel} position={[0.05, 0.28, 0.0]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.06, 0.06, 0.05, 10]} /></mesh>
        {chain}
      </group>

      <primitive ref={line} object={lineObject} />

      <group ref={bobber} visible={false}>
        <mesh position={[0, 0.03, 0]}><sphereGeometry args={[0.05, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#d9433b" roughness={0.4} /></mesh>
        <mesh position={[0, 0.03, 0]}><sphereGeometry args={[0.05, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} /><meshStandardMaterial color="#f4f4f4" roughness={0.4} /></mesh>
        <mesh position={[0, 0.1, 0]}><cylinderGeometry args={[0.006, 0.006, 0.06, 4]} /><meshStandardMaterial color="#1b1d1f" /></mesh>
      </group>

      {focused && fish && (
        <group ref={hanging} visible={false}>
          <FishModel fish={fish} tailRef={tail} />
        </group>
      )}
    </group>
  );
}
