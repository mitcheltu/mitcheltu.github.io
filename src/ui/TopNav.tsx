'use client';
import { useState } from 'react';
import { projects } from '@/data/projects';
import { contactLinks } from '@/data/site';
import { useExperience } from '@/state/experienceStore';
import { AboutModal } from './AboutModal';

type Menu = 'projects' | 'contact' | null;

export function TopNav() {
  const focusProject = useExperience((s) => s.focusProject);
  const focusChess = useExperience((s) => s.focusChess);
  const [open, setOpen] = useState<Menu>(null);
  const [aboutOpen, setAboutOpen] = useState(false);

  const toggle = (m: Menu) => setOpen((cur) => (cur === m ? null : m));

  return (
    <>
      <nav className="fixed left-1/2 top-4 z-30 flex -translate-x-1/2 items-center gap-1 rounded-full bg-black/50 px-2 py-1 text-sm text-white backdrop-blur">
        {/* Projects dropdown */}
        <div className="relative">
          <button
            onClick={() => toggle('projects')}
            aria-haspopup="menu"
            aria-expanded={open === 'projects'}
            className="rounded-full px-4 py-1.5 hover:bg-white/10"
          >
            Projects ▾
          </button>
          {open === 'projects' && (
            <ul role="menu" className="absolute left-0 mt-1 flex w-48 flex-col rounded-xl bg-zinc-900 p-1 shadow-xl">
              {projects.map((p) => (
                <li key={p.id} role="none">
                  <button
                    role="menuitem"
                    onClick={() => { focusProject(p.id); setOpen(null); }}
                    className="w-full rounded-lg px-3 py-2 text-left hover:bg-white/10"
                  >
                    {p.title}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <button onClick={() => { setAboutOpen(true); setOpen(null); }} className="rounded-full px-4 py-1.5 hover:bg-white/10">
          About
        </button>

        <button onClick={() => { focusChess(); setOpen(null); }} className="rounded-full px-4 py-1.5 hover:bg-white/10">
          Play Chess
        </button>

        {/* Contact dropdown */}
        <div className="relative">
          <button
            onClick={() => toggle('contact')}
            aria-haspopup="menu"
            aria-expanded={open === 'contact'}
            className="rounded-full px-4 py-1.5 hover:bg-white/10"
          >
            Contact ▾
          </button>
          {open === 'contact' && (
            <ul role="menu" className="absolute right-0 mt-1 flex w-44 flex-col rounded-xl bg-zinc-900 p-1 shadow-xl">
              {contactLinks.map((l) => (
                <li key={l.label} role="none">
                  <a
                    role="menuitem"
                    href={l.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setOpen(null)}
                    className="block rounded-lg px-3 py-2 hover:bg-white/10"
                  >
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </nav>

      {aboutOpen && <AboutModal onClose={() => setAboutOpen(false)} />}
    </>
  );
}
