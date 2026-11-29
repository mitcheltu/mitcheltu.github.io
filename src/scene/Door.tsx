'use client';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useFBO } from '@react-three/drei';
import * as THREE from 'three';
import { DOOR_HEIGHT, DOOR_ISLAND, DOOR_STADIUM, DOOR_WIDTH, doorFrame, inStadium, PORTAL_TURN, toIsland, toStadium, type Doorway } from './stadiumLayout';
import { groundHeight } from './player/terrain';
import { flat } from './lowPoly';
import { useDoor } from '@/state/doorStore';

// The door to the stadium (see stadiumLayout.ts for how the two doorways pair).
//
// The view through the doorway is the scene drawn a second time from a camera
// moved and turned from one doorway to the other, then pasted into the doorway in
// screen space, so it lines up with the eye exactly. A clip plane drops
// everything on the near side of the far door, so the walls and trees behind
// that camera never get in the way. The view is only drawn from the side the
// door leads from, when the doorway is on screen.

const POST = 0.16;
const LIFT_A = groundHeight(DOOR_ISLAND.x, DOOR_ISLAND.z);
const LIFT_B = groundHeight(DOOR_STADIUM.x, DOOR_STADIUM.z);
const UP = new THREE.Vector3(0, 1, 0);
const TO_STADIUM = new THREE.Quaternion().setFromAxisAngle(UP, PORTAL_TURN);
const TO_ISLAND = new THREE.Quaternion().setFromAxisAngle(UP, -PORTAL_TURN);
/** The way a doorway's front faces, as a turn about +Y from +Z. */
const facing = (d: Doorway) => Math.atan2(d.nx, d.nz);

// Scratch objects for the second view. There is one door pair, so module scope is fine.
const virtual = new THREE.PerspectiveCamera();
const clip = new THREE.Plane();
const frustum = new THREE.Frustum();
const matrix = new THREE.Matrix4();
const box = new THREE.Box3();
const size = new THREE.Vector2();
const FRONT_ISLAND = new THREE.Vector3(DOOR_ISLAND.nx, 0, DOOR_ISLAND.nz);
const FRONT_STADIUM = new THREE.Vector3(DOOR_STADIUM.nx, 0, DOOR_STADIUM.nz);

const VIEW_VERTEX = /* glsl */ `void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const VIEW_FRAGMENT = /* glsl */ `
  uniform sampler2D uView;
  uniform vec2 uSize;
  uniform float uFade;
  void main() {
    vec4 c = texture2D(uView, gl_FragCoord.xy / uSize);
    gl_FragColor = vec4(mix(vec3(0.02, 0.03, 0.05), c.rgb, uFade), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** Frame: posts, lintel, a step, and a hexagon over the top that lights when the door opens. */
function Frame({ at, lift, hexRef }: { at: Doorway; lift: number; hexRef?: React.RefObject<THREE.MeshStandardMaterial | null> }) {
  const stone = useMemo(() => flat('#f1efe6'), []);
  const dark = useMemo(() => flat('#1b1d1f'), []);
  useEffect(() => () => { stone.dispose(); dark.dispose(); }, [stone, dark]);
  const w = DOOR_WIDTH, h = DOOR_HEIGHT;
  return (
    <group position={[at.x, lift, at.z]} rotation={[0, facing(at), 0]}>
      {[-1, 1].map((s) => (
        <mesh key={s} material={stone} position={[s * (w / 2 + POST / 2), h / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[POST, h, 0.32]} />
        </mesh>
      ))}
      <mesh material={stone} position={[0, h + POST / 2, 0]} castShadow>
        <boxGeometry args={[w + POST * 2 + 0.16, POST, 0.4]} />
      </mesh>
      <mesh material={stone} position={[0, 0.04, 0.18]} receiveShadow>
        <boxGeometry args={[w + POST * 2 + 0.3, 0.08, 0.8]} />
      </mesh>
      {/* The site's hexagon, set in the lintel. */}
      <group position={[0, h + POST + 0.34, 0]}>
        <mesh material={dark} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.36, 0.36, 0.14, 6]} />
        </mesh>
        <mesh position={[0, 0, 0.075]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.22, 0.22, 0.02, 6]} />
          <meshStandardMaterial ref={hexRef} color="#2a3a2e" emissive="#7ee08a" emissiveIntensity={0} flatShading />
        </mesh>
      </group>
    </group>
  );
}

/**
 * The leaf, hinged on one post, swinging out the front of the island door. The
 * stadium's leaf is the same leaf carried through the doorway (turned with it),
 * so through either door the two line up.
 */
function Leaf({ at, lift, turn, angle }: { at: Doorway; lift: number; turn: number; angle: React.RefObject<number> }) {
  const ref = useRef<THREE.Group>(null);
  const wood = useMemo(() => flat('#2b2f33'), []);
  const trim = useMemo(() => flat('#f1efe6'), []);
  useEffect(() => () => { wood.dispose(); trim.dispose(); }, [wood, trim]);
  useFrame(() => { if (ref.current) ref.current.rotation.y = -angle.current; });
  const w = DOOR_WIDTH - 0.04, h = DOOR_HEIGHT - 0.04;
  return (
    <group position={[at.x, lift + 0.02, at.z]} rotation={[0, turn, 0]}>
    <group ref={ref} position={[-DOOR_WIDTH / 2, 0, 0.06]}>
      <mesh material={wood} position={[w / 2, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h, 0.07]} />
      </mesh>
      {[0.3, 0.7].map((y) => (
        <mesh key={y} material={trim} position={[w / 2, h * y, 0.04]}>
          <boxGeometry args={[w * 0.72, 0.05, 0.02]} />
        </mesh>
      ))}
      <mesh material={trim} position={[w - 0.14, h * 0.5, 0.06]}>
        <sphereGeometry args={[0.045, 6, 4]} />
      </mesh>
    </group>
    </group>
  );
}

export function Door() {
  const target = useFBO({ samples: 0 });
  const angle = useRef(0);
  const fade = useRef(0);
  const hexA = useRef<THREE.MeshStandardMaterial>(null);
  const hexB = useRef<THREE.MeshStandardMaterial>(null);
  const viewA = useRef<THREE.Mesh>(null);
  const viewB = useRef<THREE.Mesh>(null);

  const material = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: VIEW_VERTEX,
    fragmentShader: VIEW_FRAGMENT,
    uniforms: { uView: { value: null }, uSize: { value: new THREE.Vector2(1, 1) }, uFade: { value: 0 } },
    fog: false,
  }), []);
  const plane = useMemo(() => new THREE.PlaneGeometry(DOOR_WIDTH, DOOR_HEIGHT), []);
  useEffect(() => () => { material.dispose(); plane.dispose(); }, [material, plane]);

  // The renderer, scene and camera come from the frame state: driving them is the point.
  useFrame(({ gl, scene, camera }, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const open = useDoor.getState().open;
    angle.current += ((open ? 1.75 : 0) - angle.current) * (1 - Math.exp(-5 * dt));
    fade.current += ((open ? 1 : 0) - fade.current) * (1 - Math.exp(-3 * dt));
    for (const hex of [hexA.current, hexB.current]) if (hex) hex.emissiveIntensity = fade.current * 1.6;

    const a = viewA.current, b = viewB.current;
    if (!a || !b) return;
    a.visible = b.visible = false;
    const cam = camera as THREE.PerspectiveCamera;
    // This runs after the player has moved the camera this frame (Door mounts after Player).
    cam.updateMatrixWorld();
    const there = inStadium(cam.position.x, cam.position.z);
    const view = there ? b : a;
    const door = there ? DOOR_STADIUM : DOOR_ISLAND;
    // Only from the side the door leads from, and only once it has started to open.
    const infront = doorFrame(door, { x: cam.position.x, z: cam.position.z }).ahead > 0;
    if (!infront || fade.current < 0.01 || Math.hypot(cam.position.x - door.x, cam.position.z - door.z) > 90) return;
    matrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    frustum.setFromProjectionMatrix(matrix);
    view.updateMatrixWorld();
    if (!frustum.intersectsBox(box.setFromObject(view))) return;

    // The same eye, moved through to the other side.
    virtual.copy(cam);
    const p = (there ? toIsland : toStadium)({ x: cam.position.x, z: cam.position.z });
    virtual.position.set(p.x, cam.position.y + (there ? LIFT_A - LIFT_B : LIFT_B - LIFT_A), p.z);
    virtual.quaternion.premultiply(there ? TO_ISLAND : TO_STADIUM);
    virtual.updateMatrixWorld();
    // Keep only what lies in front of the far doorway.
    if (there) clip.set(FRONT_ISLAND, -(FRONT_ISLAND.x * DOOR_ISLAND.x + FRONT_ISLAND.z * DOOR_ISLAND.z));
    else clip.set(FRONT_STADIUM, -(FRONT_STADIUM.x * DOOR_STADIUM.x + FRONT_STADIUM.z * DOOR_STADIUM.z));

    const previous = gl.getRenderTarget(), planes = gl.clippingPlanes, autoShadow = gl.shadowMap.autoUpdate;
    gl.shadowMap.autoUpdate = false;
    gl.clippingPlanes = [clip];
    gl.setRenderTarget(target);
    gl.clear();
    gl.render(scene, virtual);
    gl.setRenderTarget(previous);
    gl.clippingPlanes = planes;
    gl.shadowMap.autoUpdate = autoShadow;

    gl.getDrawingBufferSize(size);
    const shown = view.material as THREE.ShaderMaterial;
    shown.uniforms.uView.value = target.texture;
    shown.uniforms.uSize.value.copy(size);
    shown.uniforms.uFade.value = fade.current;
    view.visible = true;
  });

  return (
    <group data-door>
      <Frame at={DOOR_ISLAND} lift={LIFT_A} hexRef={hexA} />
      <Leaf at={DOOR_ISLAND} lift={LIFT_A} turn={0} angle={angle} />
      <mesh ref={viewA} geometry={plane} material={material} position={[DOOR_ISLAND.x, LIFT_A + DOOR_HEIGHT / 2, DOOR_ISLAND.z]} rotation={[0, facing(DOOR_ISLAND), 0]} visible={false} />

      <Frame at={DOOR_STADIUM} lift={LIFT_B} hexRef={hexB} />
      <Leaf at={DOOR_STADIUM} lift={LIFT_B} turn={PORTAL_TURN} angle={angle} />
      <mesh ref={viewB} geometry={plane} material={material} position={[DOOR_STADIUM.x, LIFT_B + DOOR_HEIGHT / 2, DOOR_STADIUM.z]} rotation={[0, facing(DOOR_STADIUM), 0]} visible={false} />
    </group>
  );
}
