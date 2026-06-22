'use client';
import { projects } from '@/data/projects';
import { useExperience } from '@/state/experienceStore';

export function ProjectNav() {
  const phase = useExperience((s) => s.phase);
  const focusProject = useExperience((s) => s.focusProject);
  const focusChess = useExperience((s) => s.focusChess);
  if (phase !== 'OVERVIEW') return null;
  return (
    <nav className="fixed left-6 top-1/2 z-10 flex -translate-y-1/2 flex-col gap-2">
      {projects.map((p) => (
        <button
          key={p.id}
          onClick={() => focusProject(p.id)}
          className="rounded-lg bg-black/50 px-4 py-2 text-left text-white backdrop-blur hover:bg-black/70"
        >
          {p.title}
        </button>
      ))}
      <button
        onClick={focusChess}
        className="mt-2 rounded-lg bg-emerald-900/60 px-4 py-2 text-left text-white backdrop-blur hover:bg-emerald-900/80"
      >
        Community Chess
      </button>
    </nav>
  );
}
