'use client';
import { useState } from 'react';
import { experience } from '@/data/site';
import { InterfaceIcon } from './InterfaceIcon';
export function ExperienceList() {
  const [open, setOpen] = useState(false);
  return <section id="experience" className="quiet-about profile-section mx-auto w-full max-w-6xl px-6 py-16 md:px-10">
    <div className="profile-panel">
      <div className="profile-intro"><h2>About me</h2><p className="profile-copy">I study software engineering at UC Irvine and work on <strong>AI</strong>, <strong>robotics</strong>, and <strong>web applications</strong>.</p></div>
      <aside className="profile-id" aria-label="Education"><span className="id-label">Education</span><div><span className="id-label">University of California, Irvine</span><p>B.S. Software Engineering</p><span className="id-year">Class of 2028 <i aria-hidden="true" /> GPA 3.70</span></div><a href="/resume.pdf" target="_blank" rel="noopener noreferrer">Read my résumé<InterfaceIcon name="arrow" /></a></aside>
    </div>
    <div className="quiet-experience career-panel" data-open={open}><button className="experience-toggle" aria-expanded={open} aria-controls="experience-list" onClick={() => setOpen(value => !value)}><span className="career-icon" aria-hidden="true"><InterfaceIcon name="code" /></span><span className="career-toggle-label">Experience & research</span><span className="career-plus" aria-hidden="true">+</span></button>
      <div className="experience-dropdown" id="experience-list" inert={!open} aria-hidden={!open}><div>{experience.map((entry, index) => <article className="career-entry" key={entry.org}><span className="career-order" aria-hidden="true">0{index + 1}</span><div><h3>{entry.role}</h3><p>{entry.org}</p></div><span className="career-period">{entry.period}</span></article>)}</div></div>
    </div>
  </section>;
}
