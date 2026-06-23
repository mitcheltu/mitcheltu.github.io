'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { squareToWorld, worldToSquare } from '@/lib/coords';
import { START_FEN, boardPieces, legalTargets, findUci, type BoardPiece } from '@/lib/chessGame';
import { usePiecePrototypes } from './pieceModels';
import { useChessStore } from '@/state/chessStore';
import { useExperience } from '@/state/experienceStore';

const DRAG_LIFT = 1.3; // local height the piece is held at while dragging

function vec(square: string) {
  const { x, z } = squareToWorld(square);
  return new THREE.Vector3(x, 0, z);
}

function StaticPiece({ proto, piece, square }: { proto: THREE.Group; piece: BoardPiece; square: string }) {
  const obj = useMemo(() => proto.clone(true), [proto]);
  const { x, z } = squareToWorld(square);
  return (
    <group position={[x, 0, z]} rotation={[0, piece.color === 'black' ? Math.PI : 0, 0]}>
      <primitive object={obj} />
    </group>
  );
}

export function InteractiveChessBoard() {
  const phase = useExperience((s) => s.phase);
  const game = useChessStore((s) => s.game);
  const pending = useChessStore((s) => s.pending);
  const movedThisLoad = useChessStore((s) => s.movedThisLoad);
  const setPending = useChessStore((s) => s.setPending);
  const protos = usePiecePrototypes();
  const { camera, gl } = useThree();

  const rootRef = useRef<THREE.Group>(null);
  const dragRef = useRef<THREE.Group>(null);
  const fen = game?.fen ?? START_FEN;
  const status = game?.status ?? 'active';
  // Draggable while focused and not yet committed — including while a move is
  // pending, so the player can re-drag the same piece to a different square.
  const interactive = phase === 'CHESS_FOCUS' && !movedThisLoad && status === 'active';

  const [selectedFrom, setSelectedFrom] = useState<string | null>(null);
  const fromRef = useRef<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const bob = useRef(new THREE.Vector3());
  const vel = useRef(new THREE.Vector3());
  const anchor = useRef(new THREE.Vector3());
  const returning = useRef<THREE.Vector3 | null>(null);

  const plane = useRef(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
  const ndc = useRef(new THREE.Vector2());
  const ray = useRef(new THREE.Raycaster());
  const tmp = useRef(new THREE.Vector3());

  const select = (from: string | null) => { fromRef.current = from; setSelectedFrom(from); };

  const pointerToLocal = useCallback((clientX: number, clientY: number) => {
    const rect = gl.domElement.getBoundingClientRect();
    ndc.current.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    ray.current.setFromCamera(ndc.current, camera);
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
        bob.current.copy(vec(to)); // snap preview onto the target
        setPending({ from, to, uci });
        select(null);
        return;
      }
    }
    returning.current = vec(from); // illegal drop → swing back
  }, [fen, setPending]);

  useEffect(() => {
    if (!dragging) return;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [dragging, onMove, onUp]);

  const startDrag = (from: string) => (e: ThreeEvent<PointerEvent>) => {
    if (!interactive) return; // let the click bubble to focus the station
    e.stopPropagation();
    // If re-grabbing a piece that already has a pending move, lift it from where
    // it's previewed (the pending target) and clear the pending move.
    const startSq = pending && pending.from === from ? pending.to : from;
    if (pending) setPending(null);
    select(from);
    returning.current = null;
    bob.current.copy(vec(startSq));
    vel.current.set(0, 0, 0);
    anchor.current.copy(vec(startSq)).setY(DRAG_LIFT);
    setDragging(true);
  };

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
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

  const pieces = boardPieces(fen);
  // The piece currently lifted (being dragged / swinging back).
  const liftedSquare = selectedFrom;
  const lifted = liftedSquare ? pieces.find((p) => p.square === liftedSquare) : undefined;
  const targets = selectedFrom ? legalTargets(fen, selectedFrom) : [];

  return (
    <group ref={rootRef}>
      {pieces.map((p) => {
        if (p.square === liftedSquare) return null; // drawn by the lifted overlay
        const display = pending && p.square === pending.from ? pending.to : p.square;
        return (
          <group key={p.id} onPointerDown={startDrag(p.square)}>
            <StaticPiece proto={protos[`${p.color}-${p.type}`]} piece={p} square={display} />
          </group>
        );
      })}

      {/* legal-move markers for the selected piece */}
      {targets.map((sq) => {
        const { x, z } = squareToWorld(sq);
        return (
          <mesh key={`m-${sq}`} position={[x, 0.06, z]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.16, 24]} />
            <meshStandardMaterial color="#7CFC8A" transparent opacity={0.75} />
          </mesh>
        );
      })}

      {/* the lifted piece: outer group is positioned/tilted imperatively in
          useFrame; the inner group carries the black 180° yaw. */}
      {lifted && (
        <group ref={dragRef}>
          <group rotation={[0, lifted.color === 'black' ? Math.PI : 0, 0]}>
            <LiftedPiece proto={protos[`${lifted.color}-${lifted.type}`]} />
          </group>
        </group>
      )}
    </group>
  );
}

function LiftedPiece({ proto }: { proto: THREE.Group }) {
  const obj = useMemo(() => proto.clone(true), [proto]);
  return <primitive object={obj} />;
}
