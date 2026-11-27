/**
 * A vine that draws itself down the left margin as you scroll, sprouting leaves
 * on the way.
 *
 * The mechanism is `stroke-dashoffset` animated on a `scroll(root block)`
 * timeline — the classic "draw an SVG path" effect, but tied to reading
 * progress rather than to a duration. The path carries `pathLength="1"`, which
 * normalises its real length to 1 unit, so `stroke-dasharray: 1` works no
 * matter how the curve is later reshaped. That trick is why this needs no
 * JavaScript measuring pass and no DrawSVG plugin.
 *
 * Leaves sprout at staggered points along the same timeline, each one keyed to
 * roughly where the vine's tip will be when it opens.
 */

/** Where each leaf sits on the rail, and how far down the scroll it opens. */
const LEAVES = [
  { y: 130, side: 1, at: 6 },
  { y: 300, side: -1, at: 16 },
  { y: 470, side: 1, at: 27 },
  { y: 640, side: -1, at: 38 },
  { y: 800, side: 1, at: 48 },
  { y: 960, side: -1, at: 59 },
  { y: 1120, side: 1, at: 70 },
  { y: 1280, side: -1, at: 81 },
];

export function VineRail() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed left-2 top-0 z-0 hidden h-screen w-16 lg:block"
    >
      <svg
        viewBox="0 0 60 1400"
        preserveAspectRatio="none"
        className="h-full w-full"
      >
        {/* One continuous stem, meandering gently rather than ruled straight —
            a plumb-straight line would read as a border, not as a plant. */}
        <path
          className="vine-path"
          pathLength={1}
          d="M30 0 C 14 120, 46 220, 30 340 S 12 520, 30 660 S 48 840, 30 980 S 14 1160, 30 1400"
          fill="none"
          stroke="var(--moss)"
          strokeWidth={3}
          strokeLinecap="round"
          opacity={0.75}
        />

        {LEAVES.map((leaf, i) => (
          <g
            key={i}
            style={{
              // Each leaf gets its own slice of the scroll, so they open in
              // sequence behind the advancing tip instead of all at once.
              animation: 'unfurl linear both',
              animationTimeline: 'scroll(root block)',
              animationRange: `${leaf.at}% ${leaf.at + 8}%`,
              transformOrigin: `30px ${leaf.y}px`,
            }}
          >
            <ellipse
              cx={30 + leaf.side * 13}
              cy={leaf.y}
              rx={13}
              ry={6.5}
              fill={i % 2 === 0 ? 'var(--fern)' : 'var(--sage)'}
              opacity={0.85}
              transform={`rotate(${leaf.side * -22} ${30 + leaf.side * 13} ${leaf.y})`}
            />
          </g>
        ))}
      </svg>
    </div>
  );
}
