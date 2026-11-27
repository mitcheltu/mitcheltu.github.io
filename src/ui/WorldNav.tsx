'use client';
import Link from 'next/link';
import { useExperience } from '@/state/experienceStore';

/**
 * A single way back to the portfolio.
 *
 * Hidden while the mouse is locked, because a link you cannot point at is just
 * clutter — and unlocking to reach it is exactly what Escape already does.
 */
export function WorldNav() {
  const phase = useExperience((s) => s.phase);
  if (phase === 'EXPLORING' || phase === 'GATE') return null;

  return (
    <Link
      href="/"
      className="fixed right-6 top-6 z-30 bg-black/55 px-4 py-2 font-mono text-xs uppercase tracking-[0.18em] text-white backdrop-blur hover:bg-black/75"
    >
      Portfolio ↗
    </Link>
  );
}
