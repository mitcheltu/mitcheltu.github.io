/**
 * Full-viewport paper grain, multiplied over everything.
 *
 * Held at 12% — lighter than the 15–30% usually recommended for this effect,
 * because the leaf shapes behind it are already soft and a heavier grain turns
 * them muddy.
 */
export function Grain() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className="pointer-events-none fixed inset-0 z-50 h-full w-full"
      style={{ mixBlendMode: 'multiply', opacity: 0.12 }}
    >
      <rect width="100%" height="100%" filter="url(#paper-grain)" />
    </svg>
  );
}
