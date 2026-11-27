'use client';
import { useState } from 'react';
import { keycapShadow } from './keycapDepth';
import { ProjectMap } from './ProjectMap';
import type { Project } from '@/data/projects';
const captions: Record<string,string> = {
  'Lidar-Mapping-Autonomous-RC-Car':'LiDAR mapping & navigation',
  DroneReinforcementLearning:'Reinforcement learning for drones',
  'Mathnasium-Extension':'Tools for math tutors',
  NIMBUS:'Real-time ASL interpretation',
  'FIP-project':'Collaborative software project',
  house_advantage:'Congressional trade analysis',
};
export function ProjectCard({ project, index, pressed, hidden = false, onToggle }: { project: Project; index: number; pressed: boolean; hidden?: boolean; onToggle: () => void }) {
  const [held, setHeld] = useState(false);
  const travel = held ? 30 : pressed ? 14 : 0;
  const panelId = 'project-' + project.id;
  return <article className="project-key-slot" data-open={pressed} data-sunk={hidden} inert={hidden} aria-hidden={hidden}>
    <button className="project-key" aria-label={project.title} aria-expanded={pressed} aria-controls={panelId} data-held={held}
      onPointerDown={event => { if (event.button === 0) setHeld(true); }}
      onPointerUp={() => setHeld(false)} onPointerCancel={() => setHeld(false)} onPointerLeave={() => setHeld(false)} onBlur={() => setHeld(false)}
      onKeyDown={event => {
        if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); if (!event.repeat) setHeld(true); }
      }}
      onKeyUp={event => {
        if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); if (held) { setHeld(false); onToggle(); } }
      }}
      onClick={() => { setHeld(false); onToggle(); }}>
      <span className="keycap-plunger"><span className="keycap-face" style={{ transform:'translate(' + (-travel * .42) + 'px,' + travel + 'px)', boxShadow:keycapShadow(48 - travel), transitionDuration:held ? '350ms' : '650ms' }}>
        <span className="keycap-number" aria-hidden="true">0{index + 1}</span><ProjectMap index={index} />
        <span className="keycap-title">{project.title}</span><span className="keycap-caption">{captions[project.id] ?? 'An experiment in software.'}</span><span className="keycap-mark" aria-hidden="true">{pressed ? '−' : '+'}</span>
      </span></span>
    </button>
    <div className="keycap-detail" id={panelId} inert={!pressed} aria-hidden={!pressed}><div><div className="keycap-detail-content">
      <p>{project.description}</p>
      <ul>{project.links.map(link => <li key={link.url}><a href={link.url} target="_blank" rel="noopener noreferrer">{link.label} ↗</a></li>)}</ul>
    </div></div></div>
  </article>;
}
