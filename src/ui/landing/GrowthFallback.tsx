'use client';
import { useEffect } from 'react';

/**
 * Reveal fallback for browsers without scroll-driven animations.
 *
 * Native `animation-timeline` covers roughly 84% of browsers (Chrome/Edge 115+,
 * Firefox 132+, Safari 18+). The rest would otherwise be left looking at
 * elements stuck at `opacity: 0`, because the CSS sets the "before" state and
 * nothing ever advances it.
 *
 * So: feature-detect, and only if unsupported, observe the growth elements and
 * add `.in-view`. The matching `@supports not (...)` block in globals.css turns
 * those same classes into plain CSS transitions.
 *
 * Nothing runs at all on supporting browsers — no observer, no listeners.
 */
export function GrowthFallback() {
  useEffect(() => {
    const supportsTimeline =
      typeof CSS !== 'undefined' &&
      CSS.supports?.('animation-timeline: view()');
    if (supportsTimeline) return;

    const elements = document.querySelectorAll('.grow, .unfurl, .stem');
    if (elements.length === 0) return;

    // No IntersectionObserver either (very old browsers): show everything
    // rather than hide it. A plain page beats an empty one.
    if (typeof IntersectionObserver === 'undefined') {
      elements.forEach((el) => el.classList.add('in-view'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('in-view');
          // Growth is one-way. Once something has sprouted it stays sprouted,
          // and un-observing keeps the callback cheap on long pages.
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: '0px 0px -12% 0px', threshold: 0.05 },
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return null;
}
