/**
 * The page's backdrop: a canopy of soft leaf shapes, drifting slowly.
 *
 * Leaves are drawn as CSS blobs rather than SVG paths — a leaf is just an
 * ellipse with two opposite corners pulled to points, which `border-radius`
 * with four values expresses exactly, and it costs no markup. Blur and low
 * opacity keep them as depth rather than as decoration competing with the type.
 *
 * Motion is CSS keyframes only: no rAF, nothing to tear down, and
 * `prefers-reduced-motion` stills it in globals.css.
 */

interface Leaf {
  tint: string;
  top: string;
  left: string;
  size: string;
  rotate: number;
  blur: number;
  opacity: number;
  animation: string;
}

const LEAVES: Leaf[] = [
  { tint: 'var(--moss)', top: '-10%', left: '-6%', size: '34vw', rotate: 18, blur: 30, opacity: 0.5, animation: 'leaf-drift-a 38s ease-in-out infinite' },
  { tint: 'var(--fern)', top: '6%', left: '68%', size: '30vw', rotate: -24, blur: 26, opacity: 0.45, animation: 'leaf-drift-b 45s ease-in-out infinite' },
  { tint: 'var(--sage)', top: '30%', left: '4%', size: '26vw', rotate: 42, blur: 34, opacity: 0.4, animation: 'leaf-drift-b 52s ease-in-out infinite' },
  { tint: 'var(--moss)', top: '48%', left: '74%', size: '32vw', rotate: -8, blur: 30, opacity: 0.38, animation: 'leaf-drift-a 47s ease-in-out infinite reverse' },
  { tint: 'var(--fern)', top: '70%', left: '10%', size: '28vw', rotate: 62, blur: 28, opacity: 0.42, animation: 'leaf-drift-a 41s ease-in-out infinite' },
  { tint: 'var(--sage)', top: '88%', left: '58%', size: '30vw', rotate: -36, blur: 32, opacity: 0.36, animation: 'leaf-drift-b 56s ease-in-out infinite' },
];

export function Canopy() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      {LEAVES.map((leaf, i) => (
        <div
          key={i}
          className="leaf-drift absolute"
          style={{
            top: leaf.top,
            left: leaf.left,
            width: leaf.size,
            height: leaf.size,
            animation: leaf.animation,
          }}
        >
          <div
            style={{
              width: '100%',
              height: '100%',
              background: leaf.tint,
              opacity: leaf.opacity,
              filter: `blur(${leaf.blur}px)`,
              // Two pointed corners, two round ones — a leaf.
              borderRadius: '64% 8% 64% 8%',
              transform: `rotate(${leaf.rotate}deg)`,
            }}
          />
        </div>
      ))}
    </div>
  );
}
