'use client';

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
import type { FanPose } from '@/pixel/fan';
import { hexFanSprite } from '@/pixel/hexFan';

interface Props {
  /** The hero element the fan lives in; positions are relative to it. */
  areaRef: RefObject<HTMLElement | null>;
  /** Shared with the engine, which reads it every frame. */
  poseRef: RefObject<FanPose>;
}

const FRAMES = 6;
const SPRITE = hexFanSprite(FRAMES);
const ARC_R = 46, ARC_SPAN = 0.95; // radius and half-angle of the turn arrow behind the fan
const deg = (r: number) => (r * 180) / Math.PI;

/** The curved two-headed arrow, in the fan's own frame (the fan blows toward +x). */
function arcGeometry() {
  const a1 = Math.PI - ARC_SPAN, a2 = Math.PI + ARC_SPAN;
  const P = (a: number) => [ARC_R * Math.cos(a), ARC_R * Math.sin(a)];
  const [x1, y1] = P(a1), [x2, y2] = P(a2);
  const arc = `M${x1.toFixed(2)} ${y1.toFixed(2)} A${ARC_R} ${ARC_R} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
  const head = (a: number, dir: 1 | -1) => {
    const [x, y] = P(a);
    const tx = -Math.sin(a) * dir, ty = Math.cos(a) * dir, nx = Math.cos(a), ny = Math.sin(a);
    const pts = [[x + tx * 9, y + ty * 9], [x + nx * 6.5, y + ny * 6.5], [x - nx * 6.5, y - ny * 6.5]];
    return `M${pts.map((p) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join('L')}Z`;
  };
  return { arc, heads: head(a2, 1) + head(a1, -1) };
}
const ARC = arcGeometry();

/** A few hexagon "puffs" in front of the fan that show which way it blows. */
const AIR = [[36, 0], [44, 0], [52, 0], [39, -9], [47, -9], [39, 9], [47, 9]].map(([x, y], i) => {
  let d = '';
  for (let k = 0; k < 6; k++) {
    const a = (Math.PI / 3) * k - Math.PI / 2;
    d += `${k ? 'L' : 'M'}${(x + 2.6 * Math.cos(a)).toFixed(2)} ${(y + 2.6 * Math.sin(a)).toFixed(2)}`;
  }
  return { d: `${d}Z`, i };
});

/**
 * A desk fan you can place anywhere over the field. It grows under the
 * pointer to say "press me"; a curved two-headed arrow appears around it to
 * say "turn me".
 * Click (or Enter/Space) toggles it; drag the body to move it (or arrow keys);
 * drag the arrow to turn it (or arrow keys on the arrow).
 */
export function FanControl({ areaRef, poseRef }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [angle, setAngle] = useState(-2.45);
  const [on, setOn] = useState(false);
  const [turning, setTurning] = useState(false);
  const drag = useRef({ active: false, moved: false, sx: 0, sy: 0, ox: 0, oy: 0 });
  const turn0 = useRef({ pointer: 0, fan: 0 });

  // First placement comes from CSS; read it back once so the engine knows where the fan is.
  useEffect(() => {
    const area = areaRef.current, el = wrapRef.current;
    if (!area || !el) return;
    const a = area.getBoundingClientRect(), r = el.getBoundingClientRect();
    poseRef.current = { ...poseRef.current, x: r.left - a.left + r.width / 2, y: r.top - a.top + r.height / 2 };
  }, [areaRef, poseRef]);

  const current = () => pos ?? { x: poseRef.current.x, y: poseRef.current.y };
  const place = (x: number, y: number) => {
    const area = areaRef.current;
    const w = area?.clientWidth ?? 0, h = area?.clientHeight ?? 0;
    const nx = Math.max(40, Math.min(w - 40, x)), ny = Math.max(90, Math.min(h - 60, y));
    setPos({ x: nx, y: ny });
    poseRef.current = { ...poseRef.current, x: nx, y: ny };
  };
  const turn = (a: number) => {
    setAngle(a);
    poseRef.current = { ...poseRef.current, angle: a };
  };
  const toggle = () => {
    const next = !on;
    setOn(next);
    poseRef.current = { ...poseRef.current, on: next };
  };
  const local = (e: PointerEvent) => {
    const a = areaRef.current?.getBoundingClientRect();
    return { x: e.clientX - (a?.left ?? 0), y: e.clientY - (a?.top ?? 0) };
  };

  const onBodyDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const p = local(e), c = current();
    drag.current = { active: true, moved: false, sx: p.x, sy: p.y, ox: c.x, oy: c.y };
  };
  const onBodyMove = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d.active) return;
    const p = local(e);
    if (!d.moved && Math.hypot(p.x - d.sx, p.y - d.sy) < 5) return;
    d.moved = true;
    place(d.ox + p.x - d.sx, d.oy + p.y - d.sy);
  };
  const onBodyUp = () => { drag.current.active = false; };
  const onBodyClick = () => {
    if (drag.current.moved) { drag.current.moved = false; return; }
    toggle();
  };
  const onBodyKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const step = e.shiftKey ? 40 : 12, c = current();
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const m = moves[e.key];
    if (!m) return;
    e.preventDefault();
    e.stopPropagation();
    place(c.x + m[0], c.y + m[1]);
  };

  // Turning is relative: grab the arrow anywhere and the fan turns by as much as the pointer swings.
  const pointerAngle = (e: PointerEvent) => {
    const p = local(e), c = current();
    return Math.atan2(p.y - c.y, p.x - c.x);
  };
  const onTurnDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    turn0.current = { pointer: pointerAngle(e), fan: angle };
    setTurning(true);
  };
  const onTurnMove = (e: PointerEvent<HTMLButtonElement>) => {
    if (!turning) return;
    turn(turn0.current.fan + pointerAngle(e) - turn0.current.pointer);
  };
  const onTurnUp = () => setTurning(false);
  const onTurnKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const step = (e.shiftKey ? 45 : 15) * (Math.PI / 180);
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); turn(angle - step); }
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); turn(angle + step); }
  };

  const style = pos ? { left: pos.x, top: pos.y } : undefined;
  const rot = { transform: `rotate(${deg(angle)}deg)` };

  return (
    <div ref={wrapRef} className="ph-fan" data-on={on} data-turning={turning} style={style}>
      <button
        type="button"
        className="ph-fan-turn"
        aria-label="Turn the fan. Arrow keys rotate it."
        style={rot}
        onPointerDown={onTurnDown}
        onPointerMove={onTurnMove}
        onPointerUp={onTurnUp}
        onPointerCancel={onTurnUp}
        onKeyDown={onTurnKey}
      >
        <svg viewBox="-62 -62 124 124" width="124" height="124" aria-hidden="true">
          <path d={ARC.arc} className="ph-fan-arc-hit" />
          <path d={ARC.arc} className="ph-fan-arc-under" />
          <path d={ARC.heads} className="ph-fan-arc-under" />
          <path d={ARC.arc} className="ph-fan-arc" />
          <path d={ARC.heads} className="ph-fan-arc-head" />
        </svg>
      </button>
      <button
        type="button"
        className="ph-fan-body"
        aria-pressed={on}
        aria-label={on ? 'Fan on — press to switch off. Arrow keys move it.' : 'Fan off — press to switch on. Arrow keys move it.'}
        onPointerDown={onBodyDown}
        onPointerMove={onBodyMove}
        onPointerUp={onBodyUp}
        onPointerCancel={onBodyUp}
        onClick={onBodyClick}
        onKeyDown={onBodyKey}
      >
        <svg viewBox="-34 -34 68 68" width="68" height="68" aria-hidden="true">
          <g className="ph-fan-air" style={rot}>
            {AIR.map((a) => <path key={a.i} d={a.d} style={{ animationDelay: `${(a.i % 3) * 0.09}s` }} />)}
          </g>
          {SPRITE.body.map((d, i) => (
            <g key={i} className={i === 0 ? 'ph-fan-frame ph-fan-frame-0' : 'ph-fan-frame'} style={{ animationDelay: `${(i * 0.3) / FRAMES - 0.3}s` }}>
              <path d={d} className="ph-fan-hex-body" />
              <path d={SPRITE.blades[i]} className="ph-fan-hex-blade" />
            </g>
          ))}
          <path d={SPRITE.cage} className="ph-fan-hex-cage" />
          <path d={SPRITE.hub} className="ph-fan-hex-hub" />
        </svg>
      </button>
    </div>
  );
}
