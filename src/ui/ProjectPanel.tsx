'use client';
import { getProject } from '@/data/projects';
import { useExperience } from '@/state/experienceStore';

export function ProjectPanel() {
  const phase = useExperience((s) => s.phase);
  const selectedProjectId = useExperience((s) => s.selectedProjectId);
  if (phase !== 'PROJECT_FOCUS' || !selectedProjectId) return null;
  const project = getProject(selectedProjectId);
  return (
    <aside className="fixed right-6 top-1/2 z-10 w-80 -translate-y-1/2 rounded-2xl bg-black/60 p-6 text-white backdrop-blur">
      <h2 className="text-xl font-semibold">{project.title}</h2>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={project.image} alt="" className="my-3 w-full rounded-lg bg-white/10" />
      <p className="text-sm text-white/80">{project.description}</p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {project.tags.map((t) => (
          <li key={t} className="rounded-full bg-white/10 px-2 py-0.5 text-xs">{t}</li>
        ))}
      </ul>
      <div className="mt-4 flex flex-col gap-1">
        {project.links.map((l) => (
          <a key={l.url} href={l.url} className="text-sm text-emerald-300 hover:underline">{l.label}</a>
        ))}
      </div>
    </aside>
  );
}
