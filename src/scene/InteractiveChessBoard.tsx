'use client';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { squareToWorld, worldToSquare } from '@/lib/coords';
import { boardPieces, legalTargets, findUci, sideToMove, type BoardPiece } from '@/lib/chessGame';
import { diffPositions as diff } from '@/lib/boardDiff';
import { usePiecePrototypes } from './pieceModels';
import { useMatch } from '@/state/matchStore';
import { useExperience } from '@/state/experienceStore';
import { DragHint } from './DragHint';

// The board you play on. Board space: one unit per square, rank 1 at -Z.
//
// You can only lift your own pieces, on your own turn. A piece you drop falls
// the last bit onto its square; the engine's pieces hop there in an arc. Either
// way the landing is a stomp — the piece squashes and a ring of little hexagon
// puffs bursts out round its base — and a capture goes up in a bigger cloud.
// The last move's two squares stay lit.

const DRAG_LIFT = 1.3; // height the piece is held at while dragging
const HOP_TIME = 0.42;
const DROP_TIME = 0.16;
const HOP_HEIGHT = 1.5;
const PUFFS = 28;

const LIGHT = '#f2d64b';

function vec(square: string) {
  const { x, z } = squareToWorld(square);
  return new THREE.Vector3(x, 0, z);
}

const longColor = (c: 'w' | 'b') => (c === 'w' ? 'white' : 'black');

function PieceModel({ proto, piece }: { proto: THREE.Group; piece: Pick<BoardPiece, 'color'> }) {
  const obj = useMemo(() => proto.clone(true), [proto]);
  return (
    <group rotation={[0, piece.color === 'black' ? Math.PI : 0, 0]}>
      <primitive object={obj} />
    </group>
  );
}

/** One piece moving: from somewhere above or beside its new square, to it. */
interface Flight {
  square: string;
  from: THREE.Vector3;
  kind: 'hop' | 'drop';
  start: number;
  landed: boolean;
}
interface Ghost { piece: BoardPiece; start: number }
interface Puff { m: THREE.Mesh; age: number; life: number; v: THREE.Vector3; grow: number }

export function InteractiveChessBoard() {
  const phase = useExperience((s) => s.phase);
  const fen = useMatch((s) => s.fen);
  const moves = useMatch((s) => s.moves);
  const stage = useMatch((s) => s.stage);
  const thinking = useMatch((s) => s.thinking);
  const playerColor = useMatch((s) => s.playerColor);
  const playerMove = useMatch((s) => s.playerMove);
  const protos = usePiecePrototypes();
  const { camera, gl } = useThree();

  const rootRef = useRef<THREE.Group>(null);
  const dragRef = useRef<THREE.Group>(null);
  const mine = longColor(playerColor);
  // Your pieces, on your turn. The store checks all of this again on the way in;
  // this just stops a piece lifting when it cannot move.
  const yourTurn =
    phase === 'FOCUS_CHESS' &&
    stage === 'PLAYING' &&
    !thinking &&
    sideToMove(fen) === playerColor;

  const [selectedFrom, setSelectedFrom] = useState<string | null>(null);
  const fromRef = useRef<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const bob = useRef(new THREE.Vector3());
  const vel = useRef(new THREE.Vector3());
  const anchor = useRef(new THREE.Vector3());
  const returning = useRef<THREE.Vector3 | null>(null);
  /** Where a dropped piece was let go, so its fall starts there. */
  const dropAt = useRef<{ square: string; at: THREE.Vector3 } | null>(null);

  const plane = useRef(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
  const ndc = useRef(new THREE.Vector2());
  const ray = useRef(new THREE.Raycaster());
  const tmp = useRef(new THREE.Vector3());
  const worldPos = useRef(new THREE.Vector3());

  // Animation: pieces in flight by square, the taken piece fading, and the puffs.
  const pieceGroups = useRef(new Map<string, THREE.Group>());
  const flights = useRef<Flight[]>([]);
  const ghostRef = useRef<THREE.Group>(null);
  const [ghost, setGhost] = useState<Ghost | null>(null);
  const puffMeshes = useRef<(THREE.Mesh | null)[]>([]);
  const puffs = useRef<Puff[]>([]);
  const clock = useRef(0);
  const prevPieces = useRef<BoardPiece[] | null>(null);
  const pendingStomps = useRef<{ at: THREE.Vector3; big: boolean; when: number }[]>([]);

  const select = (from: string | null) => { fromRef.current = from; setSelectedFrom(from); };

  // A new position: work out what moved and send it on its way. A layout
  // effect, so the moved piece starts where it came from rather than flashing
  // on its new square for a frame first.
  const pieces = useMemo(() => boardPieces(fen), [fen]);
  useLayoutEffect(() => {
    const before = prevPieces.current;
    prevPieces.current = pieces;
    if (!before || moves.length === 0) { flights.current = []; return; }
    const { moves: moved, captured } = diff(before, pieces);
    if (!moved.length) return;
    const now = clock.current;
    const dropped = dropAt.current;
    dropAt.current = null;
    let landAt = now + HOP_TIME;
    flights.current = moved.map(({ from, to }) => {
      const isDrop = dropped?.square === to;
      if (isDrop) landAt = now + DROP_TIME;
      const start = isDrop ? dropped.at.clone() : vec(from);
      pieceGroups.current.get(to)?.position.set(start.x - vec(to).x, start.y, start.z - vec(to).z);
      return { square: to, from: start, kind: isDrop ? 'drop' : 'hop', start: now, landed: false } as Flight;
    });
    const taken = captured[0];
    if (taken) {
      // The captured piece stays put until the mover lands on it, then goes up in smoke.
      setGhost({ piece: taken, start: landAt });
      pendingStomps.current.push({ at: vec(taken.square), big: true, when: landAt });
    }
  }, [pieces, moves.length]);

  const pointerToLocal = useCallback((clientX: number, clientY: number) => {
    const rect = gl.domElement.getBoundingClientRect();
    ndc.current.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    ray.current.setFromCamera(ndc.current, camera);
    // Drag on the horizontal plane through the board's surface.
    if (rootRef.current) {
      rootRef.current.getWorldPosition(worldPos.current);
      plane.current.constant = -worldPos.current.y;
    }
    const hit = tmp.current;
    if (!ray.current.ray.intersectPlane(plane.current, hit)) return null;
    return rootRef.current ? rootRef.current.worldToLocal(hit.clone()) : hit.clone();
  }, [camera, gl]);

  const onMove = useCallback((e: PointerEvent) => {
    const p = pointerToLocal(e.clientX, e.clientY);
    if (p) anchor.current.set(p.x, DRAG_LIFT, p.z);
  }, [pointerToLocal]);

  const onUp = useCallback(() => {
    setDragging(false);
    const from = fromRef.current;
    if (!from) return;
    let to: string | null = null;
    try { to = worldToSquare(bob.current.x, bob.current.z); } catch { to = null; }
    if (to && legalTargets(fen, from).includes(to)) {
      const uci = findUci(fen, from, to);
      if (uci) {
        dropAt.current = { square: to, at: bob.current.clone() };
        select(null);
        void playerMove(uci);
        return;
      }
    }
    returning.current = vec(from); // illegal drop → swing back
  }, [fen, playerMove]);

  useEffect(() => {
    if (!dragging) return;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [dragging, onMove, onUp]);

  const startDrag = (piece: BoardPiece) => (e: ThreeEvent<PointerEvent>) => {
    // Only your own pieces, on your turn; the engine's never come up.
    if (!yourTurn || piece.color !== mine) return;
    e.stopPropagation();
    select(piece.square);
    returning.current = null;
    bob.current.copy(vec(piece.square));
    vel.current.set(0, 0, 0);
    anchor.current.copy(vec(piece.square)).setY(DRAG_LIFT);
    setDragging(true);
  };

  const puff = (at: THREE.Vector3, big: boolean) => {
    const n = big ? 12 : 8;
    for (let k = 0; k < n; k++) {
      const m = puffMeshes.current.find((p) => p && !p.visible && !puffs.current.some((q) => q.m === p));
      if (!m) break;
      const a = (k / n) * Math.PI * 2 + Math.random() * 0.4, sp = (big ? 1.6 : 1.1) * (0.7 + Math.random() * 0.6);
      m.visible = true;
      m.position.set(at.x + Math.cos(a) * 0.3, 0.12, at.z + Math.sin(a) * 0.3);
      m.rotation.set(0, Math.random() * Math.PI, 0);
      m.scale.setScalar(0.12);
      puffs.current.push({ m, age: 0, life: 0.55 + Math.random() * 0.25, v: new THREE.Vector3(Math.cos(a) * sp, (big ? 0.9 : 0.5) + Math.random() * 0.5, Math.sin(a) * sp), grow: big ? 0.42 : 0.3 });
    }
  };

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    clock.current += dt;
    const now = clock.current;

    // ---- pieces in flight: hop or fall, then stomp
    for (const [square, g] of pieceGroups.current) {
      const f = flights.current.find((x) => x.square === square);
      if (!f) { g.position.set(0, 0, 0); g.scale.set(1, 1, 1); continue; }
      const to = vec(square), dur = f.kind === 'hop' ? HOP_TIME : DROP_TIME;
      const u = Math.min(1, (now - f.start) / dur);
      if (u < 1) {
        if (f.kind === 'hop') {
          const e = u * u * (3 - 2 * u);
          g.position.set((f.from.x - to.x) * (1 - e), Math.sin(u * Math.PI) * HOP_HEIGHT, (f.from.z - to.z) * (1 - e));
          g.scale.set(1 - 0.08 * Math.sin(u * Math.PI), 1 + 0.12 * Math.sin(u * Math.PI), 1 - 0.08 * Math.sin(u * Math.PI));
        } else {
          g.position.set((f.from.x - to.x) * (1 - u), f.from.y * (1 - u * u), (f.from.z - to.z) * (1 - u));
        }
      } else {
        if (!f.landed) { f.landed = true; puff(to, false); }
        // The stomp: squash on landing, spring back.
        const s = now - f.start - dur;
        const squash = Math.exp(-s * 9) * Math.cos(s * 22) * 0.28;
        g.position.set(0, 0, 0);
        g.scale.set(1 + squash * 0.6, 1 - squash, 1 + squash * 0.6);
        if (s > 0.6) { g.scale.set(1, 1, 1); flights.current = flights.current.filter((x) => x !== f); }
      }
    }

    // ---- the captured piece: shrinks and lifts away as the mover lands on it
    pendingStomps.current = pendingStomps.current.filter((p) => {
      if (now < p.when) return true;
      puff(p.at, p.big);
      return false;
    });
    const gh = ghostRef.current;
    if (gh && ghost) {
      const s = now - ghost.start;
      const k = s < 0 ? 1 : Math.max(0, 1 - s / 0.3);
      gh.visible = k > 0;
      gh.scale.setScalar(Math.max(0.001, k));
      gh.position.y = s < 0 ? 0 : s * 2;
    }

    // ---- puffs: burst out, grow, rise, fade
    puffs.current = puffs.current.filter((p) => {
      p.age += dt;
      const t = p.age / p.life;
      if (t >= 1) { p.m.visible = false; return false; }
      p.v.multiplyScalar(Math.max(0, 1 - 4 * dt));
      p.m.position.addScaledVector(p.v, dt);
      p.m.scale.setScalar(0.12 + p.grow * Math.sqrt(t));
      (p.m.material as THREE.MeshStandardMaterial).opacity = 0.9 * (1 - t);
      return true;
    });

    // ---- the piece in your hand
    const g = dragRef.current;
    if (!g) return;
    if (dragging) {
      // Pendulum: spring-damper toward the held point, leaning into velocity.
      tmp.current.subVectors(anchor.current, bob.current).multiplyScalar(60 * dt);
      vel.current.add(tmp.current).multiplyScalar(Math.max(0, 1 - 7 * dt));
      bob.current.addScaledVector(vel.current, dt);
      g.position.copy(bob.current);
      g.rotation.set(
        THREE.MathUtils.clamp(vel.current.z * 0.04, -0.5, 0.5),
        0,
        THREE.MathUtils.clamp(-vel.current.x * 0.04, -0.5, 0.5),
      );
    } else if (returning.current) {
      bob.current.lerp(returning.current, Math.min(1, dt * 12));
      g.position.copy(bob.current);
      g.rotation.set(0, 0, 0);
      if (bob.current.distanceTo(returning.current) < 0.02) {
        returning.current = null;
        select(null);
      }
    }
  });

  const puffGeometry = useMemo(() => new THREE.CylinderGeometry(1, 1, 0.5, 6), []);
  useEffect(() => () => puffGeometry.dispose(), [puffGeometry]);

  const liftedSquare = selectedFrom;
  const lifted = liftedSquare ? pieces.find((p) => p.square === liftedSquare) : undefined;
  const targets = selectedFrom ? legalTargets(fen, selectedFrom) : [];
  const last = moves.length ? moves[moves.length - 1] : null;
  const lastSquares = last ? [last.slice(0, 2), last.slice(2, 4)] : [];

  return (
    <group ref={rootRef}>
      {/* The last move: where it came from, and where it went, a little brighter. */}
      {lastSquares.map((sq, i) => {
        const { x, z } = squareToWorld(sq);
        return (
          <mesh key={`last-${i}`} position={[x, 0.02, z]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.96, 0.96]} />
            <meshBasicMaterial color={LIGHT} transparent opacity={i === 1 ? 0.78 : 0.5} depthWrite={false} toneMapped={false} />
          </mesh>
        );
      })}

      {pieces.map((p) => {
        if (p.square === liftedSquare) return null; // drawn by the lifted overlay
        const { x, z } = squareToWorld(p.square);
        return (
          <group key={p.id} position={[x, 0, z]} onPointerDown={startDrag(p)}>
            <group ref={(g) => { if (g) pieceGroups.current.set(p.square, g); else pieceGroups.current.delete(p.square); }}>
              <PieceModel proto={protos[`${p.color}-${p.type}`]} piece={p} />
            </group>
          </group>
        );
      })}

      {/* legal-move markers for the selected piece */}
      {targets.map((sq) => {
        const { x, z } = squareToWorld(sq);
        return (
          <mesh key={`m-${sq}`} position={[x, 0.06, z]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.16, 6]} />
            <meshStandardMaterial color="#7ee08a" transparent opacity={0.8} />
          </mesh>
        );
      })}

      {/* the lifted piece: positioned and tilted in useFrame */}
      {lifted && (
        <group ref={dragRef}>
          <PieceModel proto={protos[`${lifted.color}-${lifted.type}`]} piece={lifted} />
        </group>
      )}

      {ghost && (
        <group position={vec(ghost.piece.square).toArray()}>
          <group ref={ghostRef}>
            <PieceModel key={ghost.piece.id} proto={protos[`${ghost.piece.color}-${ghost.piece.type}`]} piece={ghost.piece} />
          </group>
        </group>
      )}

      {/* Until your first move: show how to make one. */}
      {yourTurn && !selectedFrom && !moves.some((_, i) => (i % 2 === 0) === (playerColor === 'w')) && <DragHint fen={fen} color={playerColor} />}

      {Array.from({ length: PUFFS }, (_, i) => (
        <mesh key={i} ref={(m) => { puffMeshes.current[i] = m; }} geometry={puffGeometry} visible={false}>
          <meshStandardMaterial color="#f6f4ee" flatShading transparent opacity={0.9} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}
