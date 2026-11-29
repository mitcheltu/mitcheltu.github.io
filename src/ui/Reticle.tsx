'use client';
import { useEffect, useState } from 'react';
import { useExperience } from '@/state/experienceStore';
import { useWorldHud } from '@/state/worldHudStore';
import { useDoor } from '@/state/doorStore';
import { DoorIcon, KnightIcon, MailIcon, PlayIcon, RodIcon, RunIcon } from './icons';
import { INTERACTABLES, type InteractionTarget } from '@/scene/worldLayout';

const ICONS: Record<InteractionTarget, (p: { size?: number }) => React.ReactNode> = {
  chess: KnightIcon,
  pond: RodIcon,
  track: RunIcon,
  door: DoorIcon,
  mail: MailIcon,
  video: PlayIcon,
};

/**
 * Centre dot, and when something is in reach, the E key and an icon for what
 * it does. With the mouse locked there is nothing to hover, so being close has
 * to announce itself.
 */
export function Reticle() {
  const phase = useExperience((s) => s.phase);
  const target = useWorldHud((s) => s.prompt);
  const doorOpen = useDoor((s) => s.open);

  if (phase !== 'EXPLORING') return null;
  const it = INTERACTABLES.find((i) => i.id === target);
  const Icon = it ? ICONS[it.id] : null;

  return (
    <div className="w-ui pointer-events-none fixed inset-0 z-20 flex flex-col items-center justify-center">
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-white/80 mix-blend-difference" />
      {it && Icon && (
        <p role="status" className="w-prompt" aria-label={`E: ${it.id === 'door' && doorOpen ? 'Close the door' : it.label}`}>
          <span className="w-key">E</span>
          <Icon size={22} />
        </p>
      )}
    </div>
  );
}

// Each key the panel teaches, and the codes that count as pressing it.
const KEYS: { id: string; label: string; codes: string[] }[] = [
  { id: 'w', label: 'W', codes: ['KeyW', 'ArrowUp'] },
  { id: 'a', label: 'A', codes: ['KeyA', 'ArrowLeft'] },
  { id: 's', label: 'S', codes: ['KeyS', 'ArrowDown'] },
  { id: 'd', label: 'D', codes: ['KeyD', 'ArrowRight'] },
  { id: 'shift', label: '⇧', codes: ['ShiftLeft', 'ShiftRight'] },
  { id: 'e', label: 'E', codes: ['KeyE'] },
];
const BY_CODE = new Map(KEYS.flatMap((k) => k.codes.map((c) => [c, k.id] as const)));
// Kept for the whole visit, so sitting down at the board and getting up doesn't start over.
const tried = new Set<string>();

/** The keys, drawn, each lighting up once it's been pressed; gone once all of them have. */
export function Controls() {
  const phase = useExperience((s) => s.phase);
  const [pressed, setPressed] = useState(() => new Set(tried));
  const [gone, setGone] = useState(() => tried.size === KEYS.length);
  const active = phase === 'EXPLORING' && !gone;

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      const id = BY_CODE.get(e.code);
      if (!id || tried.has(id)) return;
      tried.add(id);
      setPressed(new Set(tried));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active]);

  const done = pressed.size === KEYS.length;
  // Let the last key light up before the panel goes.
  useEffect(() => {
    if (!done || gone) return;
    const t = window.setTimeout(() => setGone(true), 1400);
    return () => window.clearTimeout(t);
  }, [done, gone]);

  if (!active) return null;
  const key = (id: string) => {
    const k = KEYS.find((x) => x.id === id)!;
    return <span className="w-key" data-tone="dark" data-on={pressed.has(id)}>{k.label}</span>;
  };
  return (
    <div className="w-ui w-controls" data-done={done} aria-hidden="true">
      <span>{key('w')}{key('a')}{key('s')}{key('d')}</span>
      <span>{key('shift')} fast</span>
      <span>{key('e')} use</span>
    </div>
  );
}
