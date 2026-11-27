'use client';
import Link from 'next/link';
import { useSyncExternalStore } from 'react';
const subscribe = () => () => {};
const portalEntry = () => new URLSearchParams(window.location.search).get('entry') === 'portal';
import { useExperience } from '@/state/experienceStore';

/**
 * The entry gate.
 *
 * It exists because pointer lock can only be requested from a user gesture, so
 * something has to be clicked before the world can take the mouse. Since a
 * click is required anyway, it also carries the controls — the one moment a
 * player will actually read them.
 */
export function WorldGate() {
  const phase = useExperience((s) => s.phase);
  const enter = useExperience((s) => s.enter);
  const skipGate = useSyncExternalStore(subscribe, portalEntry, () => true);
  if (phase !== 'GATE' || skipGate) return null;

  return (
    <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#11100e]/85 text-[var(--paper)] backdrop-blur-sm">
      <p className="font-mono text-xs uppercase tracking-[0.35em] text-[var(--paper)]/60">
        The forest
      </p>

      <h1 className="mt-4 text-[clamp(2.2rem,7vw,4.5rem)] font-extrabold leading-none tracking-[-0.03em]">
        Walk around
      </h1>

      <dl className="mt-10 grid grid-cols-[auto_1fr] items-baseline gap-x-6 gap-y-3 font-mono text-sm">
        <dt className="text-[var(--bloom)]">WASD</dt>
        <dd className="text-[var(--paper)]/80">Move</dd>
        <dt className="text-[var(--bloom)]">Mouse</dt>
        <dd className="text-[var(--paper)]/80">Look</dd>
        <dt className="text-[var(--bloom)]">Shift</dt>
        <dd className="text-[var(--paper)]/80">Run</dd>
        <dt className="text-[var(--bloom)]">E</dt>
        <dd className="text-[var(--paper)]/80">Interact</dd>
        <dt className="text-[var(--bloom)]">Esc</dt>
        <dd className="text-[var(--paper)]/80">Release the mouse</dd>
      </dl>

      <button
        onClick={enter}
        className="mt-12 bg-[var(--paper)] px-10 py-4 font-mono text-sm uppercase tracking-[0.22em] text-[#11100e] transition-transform hover:translate-y-[-2px]"
      >
        Click to enter
      </button>

      <p className="mt-8 max-w-sm text-center text-xs leading-relaxed text-[var(--paper)]/50">
        Where you walk wears a path into the grass, and it stays there for
        whoever comes next.
      </p>

      <Link
        href="/"
        className="mt-10 font-mono text-xs uppercase tracking-[0.2em] text-[var(--paper)]/60 underline underline-offset-4 hover:text-[var(--paper)]"
      >
        ← Back to the portfolio
      </Link>
    </div>
  );
}
