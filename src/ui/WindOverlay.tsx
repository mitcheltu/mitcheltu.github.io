'use client';
import { useDash } from '@/state/dashStore';
import { MAX_SPEED } from '@/lib/dash';
import { useExperience } from '@/state/experienceStore';

/**
 * Wind streaks during the sprint, intensifying with speed.
 *
 * The streaks are static DOM with CSS animations; only a single custom property
 * changes as you accelerate. Speed is quantised to 0.5 m/s in the selector so
 * this re-renders a handful of times across a run rather than sixty times a
 * second — the visual difference is nil and the cost difference is not.
 */

const STREAKS = 18;

// Fixed pseudo-random placement: a real random() would reshuffle the streaks on
// every render, which reads as static rather than as wind.
const PLACEMENT = Array.from({ length: STREAKS }, (_, i) => {
  const golden = 0.6180339887;
  const top = ((i * golden) % 1) * 100;
  const delay = ((i * 0.37) % 1).toFixed(2);
  const length = 12 + ((i * 7) % 26);
  const thickness = i % 4 === 0 ? 2 : 1;
  return { top, delay, length, thickness };
});

export function WindOverlay() {
  const phase = useExperience((s) => s.phase);
  // Quantised so small speed wobbles do not thrash React.
  const speedStep = useDash((s) => Math.round(s.run.speed * 2) / 2);
  const running = useDash((s) => s.run.status === 'running');

  if (phase !== 'FOCUS_TRACK' || !running) return null;

  const intensity = Math.min(1, speedStep / MAX_SPEED);
  if (intensity <= 0.05) return null;

  return (
    <div
      aria-hidden="true"
      className="wind pointer-events-none fixed inset-0 z-10 overflow-hidden"
      style={{
        // One property drives opacity, streak speed and the edge blur.
        ['--wind' as string]: intensity.toFixed(2),
      }}
    >
      {PLACEMENT.map((s, i) => (
        <span
          key={i}
          className="wind-streak"
          style={{
            top: `${s.top}%`,
            width: `${s.length}vw`,
            height: `${s.thickness}px`,
            animationDelay: `${s.delay}s`,
          }}
        />
      ))}
      {/* Speed vignette: the frame tightens as you accelerate. */}
      <div className="wind-vignette" />

      <style jsx>{`
        .wind-streak {
          position: absolute;
          left: 100%;
          background: linear-gradient(
            to left,
            rgba(255, 255, 255, 0) 0%,
            rgba(255, 255, 255, 0.85) 50%,
            rgba(255, 255, 255, 0) 100%
          );
          opacity: calc(var(--wind) * 0.75);
          /* Faster running, faster streaks: 0.9s at a jog down to ~0.25s flat out. */
          animation: wind-rush calc(0.95s - var(--wind) * 0.7s) linear infinite;
        }

        .wind-vignette {
          position: absolute;
          inset: 0;
          background: radial-gradient(
            ellipse at center,
            transparent 35%,
            rgba(0, 0, 0, calc(var(--wind) * 0.55)) 100%
          );
        }

        @keyframes wind-rush {
          from {
            transform: translateX(0);
          }
          to {
            transform: translateX(calc(-100vw - 40vw));
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .wind-streak {
            animation: none;
            opacity: calc(var(--wind) * 0.25);
          }
        }
      `}</style>
    </div>
  );
}
