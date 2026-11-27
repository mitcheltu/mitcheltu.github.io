'use client';
import { useEffect, useRef, type ReactNode } from 'react';
export function ScrollReveal({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!root.current || !('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.animate?.([{ opacity:0, transform:'translateY(24px)' }, { opacity:1, transform:'translateY(0)' }], { duration:1400, easing:'cubic-bezier(.2,.7,.2,1)', fill:'backwards' });
        observer.unobserve(entry.target);
      });
    }, { threshold:.12 });
    root.current.querySelectorAll('.project-key-slot, .quiet-about, #thoughts, #contact, .section-heading').forEach(node => observer.observe(node));
    return () => observer.disconnect();
  }, []);
  return <div ref={root} className="soft-portfolio">{children}</div>;
}
