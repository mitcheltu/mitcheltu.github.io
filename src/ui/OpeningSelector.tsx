'use client';
import { openings } from '@/data/openings';
import { useExperience } from '@/state/experienceStore';

export function OpeningSelector() {
  const phase = useExperience((s) => s.phase);
  const selectOpening = useExperience((s) => s.selectOpening);
  if (phase !== 'IDLE') return null;
  return (
    <nav className="fixed left-6 top-1/2 z-10 -translate-y-1/2 flex flex-col gap-2">
      {openings.map((o) => (
        <button
          key={o.id}
          onClick={() => selectOpening(o.id)}
          className="rounded-lg bg-black/50 px-4 py-2 text-left text-white backdrop-blur hover:bg-black/70"
        >
          {o.name}
        </button>
      ))}
    </nav>
  );
}
