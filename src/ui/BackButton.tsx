'use client';
import { useEffect } from 'react';
import { useExperience, isFocused } from '@/state/experienceStore';

/**
 * Leaves whatever the player is sat at.
 *
 * Also binds Escape. The browser already fires Escape to release pointer lock,
 * so a player who wants out reaches for it either way; without this binding
 * they would unlock the mouse and still be stuck at the board.
 */
export function BackButton() {
  const phase = useExperience((s) => s.phase);
  const back = useExperience((s) => s.back);
  const show = isFocused(phase);

  useEffect(() => {
    if (!show) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') back();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [show, back]);

  if (!show) return null;

  return (
    <button
      onClick={back}
      className="fixed left-6 top-6 z-30 bg-black/55 px-4 py-2 font-mono text-xs uppercase tracking-[0.18em] text-white backdrop-blur hover:bg-black/75"
    >
      ← Back (Esc)
    </button>
  );
}
