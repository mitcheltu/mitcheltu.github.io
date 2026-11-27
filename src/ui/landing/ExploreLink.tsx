import Link from 'next/link';

/**
 * The seam between the flat portfolio and the 3D world.
 *
 * Shaped as a leaf, and on hover the shape shifts as if turning toward light —
 * a small, physical-feeling reward that costs one transition.
 */
export function ExploreLink({ className = '' }: { className?: string }) {
  return (
    <Link
      href="/world"
      className={`group relative inline-block ${className}`}
      data-testid="explore-link"
    >
      {/* A leaf growing behind the label, offset so the shape reads. */}
      <span
        aria-hidden="true"
        className="absolute -left-1.5 -top-1.5 h-full w-full bg-[var(--fern)]/55 transition-all duration-300 ease-out group-hover:-left-2.5 group-hover:-top-2.5"
        style={{ borderRadius: '64% 8% 64% 8%' }}
      />
      <span
        className="relative block bg-[var(--moss)] px-8 py-4 font-mono text-sm uppercase tracking-[0.22em] text-[var(--paper)] transition-all duration-300 ease-out group-hover:bg-[var(--ink)]"
        style={{ borderRadius: '64% 8% 64% 8%' }}
      >
        Explore the world →
      </span>
    </Link>
  );
}
