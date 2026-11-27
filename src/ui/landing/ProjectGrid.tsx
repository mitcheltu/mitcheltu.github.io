'use client';
import { useLayoutEffect, useRef, useState } from 'react';
import { projects } from '@/data/projects';
import { ProjectCard } from './ProjectCard';
import { SectionHeading } from './SectionHeading';
export function ProjectGrid() {
  const [selected, setSelected] = useState<string | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const before = useRef<DOMRect[]>([]);
  const toggle = (id: string) => {
    const root = grid.current;
    if (root) {
      const bounds = root.getBoundingClientRect();
      before.current = Array.from(root.children).map(child => child.getBoundingClientRect());
      Array.from(root.children).forEach((child, i) => {
        const node = child as HTMLElement, rect = before.current[i];
        node.style.setProperty('--slot-x', rect.left - bounds.left + 'px');
        node.style.setProperty('--slot-y', rect.top - bounds.top + 'px');
        node.style.setProperty('--slot-width', rect.width + 'px');
      });
    }
    setSelected(current => current === id ? null : id);
    if (selected !== id) root?.closest('section')?.scrollIntoView?.({ behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block:'start' });
  };
  useLayoutEffect(() => {
    const root = grid.current;
    if (!root) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const animations: Animation[] = [];
    Array.from(root.children).forEach((child, i) => {
      const rect = child.getBoundingClientRect(), old = before.current[i];
      if (old && !reduce && child.animate) animations.push(child.animate([
        { transform:'translate(' + (old.left - rect.left) + 'px,' + (old.top - rect.top) + 'px)' },
        { transform:'translate(' + ((old.left - rect.left) * -.065) + 'px,' + ((old.top - rect.top) * -.065) + 'px)', offset:.68 },
        { transform:'translate(' + ((old.left - rect.left) * .018) + 'px,' + ((old.top - rect.top) * .018) + 'px)', offset:.86 },
        { transform:'translate(0,0)', offset:1 },
      ], { duration:1700, easing:'cubic-bezier(.3,0,.2,1)' }));
    });
    before.current = [];
    const active = root.querySelector<HTMLElement>('[data-open="true"]');
    const update = () => { if (active) root.style.setProperty('--focus-height', active.offsetHeight + 30 + 'px'); };
    update();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    if (active) observer?.observe(active);
    return () => { observer?.disconnect(); animations.forEach(animation => animation.cancel()); };
  }, [selected]);
  return <section id="work" className="mx-auto w-full max-w-6xl px-6 pb-20 pt-6 md:px-10">
    <SectionHeading index="Sec. 01" title="Selected work" />
    <div ref={grid} className="project-keyboard-grid" data-has-selection={selected !== null}>{projects.map((project, index) => <ProjectCard key={project.id} project={project} index={index} pressed={selected === project.id} hidden={selected !== null && selected !== project.id} onToggle={() => toggle(project.id)} />)}</div>
  </section>;
}
