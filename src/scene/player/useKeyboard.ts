'use client';
import { useEffect, useRef } from 'react';
import type { MoveInput } from './playerPhysics';

// Keyboard state as a ref rather than React state: movement is read every frame
// inside useFrame, and re-rendering the whole scene graph on every keypress
// would be both pointless and expensive.

const FORWARD_KEYS = new Set(['KeyW', 'ArrowUp']);
const BACK_KEYS = new Set(['KeyS', 'ArrowDown']);
const LEFT_KEYS = new Set(['KeyA', 'ArrowLeft']);
const RIGHT_KEYS = new Set(['KeyD', 'ArrowRight']);
const SPRINT_KEYS = new Set(['ShiftLeft', 'ShiftRight']);

export function useKeyboard(enabled: boolean, embedded = false) {
  const input = useRef<MoveInput>({ forward: 0, right: 0, sprint: false });
  const held = useRef(new Set<string>());

  useEffect(() => {
    if (!enabled) {
      // Drop everything when control is taken away, so the player does not
      // keep walking because a key was down when they sat down at the board.
      held.current.clear();
      input.current = { forward: 0, right: 0, sprint: false };
      return;
    }

    const recompute = () => {
      const h = held.current;
      const any = (keys: Set<string>) => {
        for (const k of keys) if (h.has(k)) return true;
        return false;
      };
      input.current = {
        forward: (any(FORWARD_KEYS) ? 1 : 0) - (any(BACK_KEYS) ? 1 : 0),
        right: (any(RIGHT_KEYS) ? 1 : 0) - (any(LEFT_KEYS) ? 1 : 0),
        sprint: any(SPRINT_KEYS),
      };
    };

    const down = (e: KeyboardEvent) => {
      if (embedded && !document.activeElement?.closest('[data-computer-desk]')) return;
      if (embedded && [...FORWARD_KEYS, ...BACK_KEYS, ...LEFT_KEYS, ...RIGHT_KEYS].includes(e.code)) e.preventDefault();
      held.current.add(e.code);
      recompute();
    };
    const up = (e: KeyboardEvent) => {
      held.current.delete(e.code);
      recompute();
    };
    // Alt-tabbing away leaves keys stuck down otherwise.
    const blur = () => {
      held.current.clear();
      recompute();
    };

    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, [enabled, embedded]);

  return input;
}
