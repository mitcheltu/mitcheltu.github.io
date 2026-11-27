'use client';
import { useExperience } from '@/state/experienceStore';
import { useWorldHud } from '@/state/worldHudStore';

/**
 * Centre dot plus the interaction prompt.
 *
 * The prompt is what replaced click-to-focus hotspots: with the mouse locked
 * there is no cursor to hover with, so proximity has to announce itself.
 */
export function Reticle() {
  const phase = useExperience((s) => s.phase);
  const prompt = useWorldHud((s) => s.prompt);

  if (phase !== 'EXPLORING') return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col items-center justify-center">
      <span
        aria-hidden="true"
        className="h-1.5 w-1.5 rounded-full bg-[var(--paper)]/70 mix-blend-difference"
      />
      {prompt && (
        <p
          role="status"
          className="mt-8 bg-black/45 px-4 py-2 font-mono text-xs uppercase tracking-[0.2em] text-[var(--paper)] backdrop-blur"
        >
          <span className="text-[var(--bloom)]">E</span> — {prompt}
        </p>
      )}
    </div>
  );
}
