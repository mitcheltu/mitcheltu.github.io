'use client';
import { asset } from '@/lib/asset';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

/** Pre-rendered fern layers animate as three compositor surfaces. */
export function LeafPortal() {
  const [entering, setEntering] = useState(false);
  const section = useRef<HTMLElement>(null);
  useEffect(() => {
    const element = section.current;
    if (!element) return;
    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => element.classList.toggle('portal-visible', entry.isIntersecting));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return <section ref={section} className={`portal-section ${entering ? 'portal-entering' : ''}`} aria-label="Explore the forest">
    <div className="portal-caption"><span>Beyond the work</span><span>An interactive world / 01</span></div>
    <Link href="/world" data-testid="explore-link" className="leaf-portal" aria-label="Click to enter the forest" onClick={(event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (entering) return;
      setEntering(true);
      window.setTimeout(() => { window.location.assign('/world?entry=portal'); }, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 850);
    }}>
      <div className="portal-foliage" aria-hidden="true">
        {[0, 1, 2].map(layer => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={layer} className={`fern-layer fern-layer-${layer}`} src={asset(`/portal/fern-layer-${layer}.webp`)} alt="" width={1200} height={1200} loading="lazy" decoding="async" />
        ))}
      </div>
      <span className="portal-label"><span>Step inside</span><strong>{entering ? 'Entering' : 'Click to enter'}</strong><span>↓</span></span>
    </Link>
    <p className="portal-note">A quieter place to explore.</p>
    <div className="portal-blackout" aria-hidden="true" />
  </section>;
}
