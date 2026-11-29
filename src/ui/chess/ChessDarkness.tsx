'use client';
import { useExperience } from '@/state/experienceStore';

/**
 * The world going dark around the board.
 *
 * A radial gradient — clear over the middle of the screen where the board is,
 * opaque at the edges — fading in over the same beat the camera takes to settle
 * into its seat. It does two jobs: it separates playing a game from wandering a
 * garden, and it hides the 180° camera swing when the player picks Black, which
 * would otherwise sweep the whole scene past in one lurch.
 *
 * A DOM element rather than a shader: the PostFX chain is already doing work
 * every frame, and this is one div. The fade is a CSS animation rather than a
 * state flip, so mounting the element *is* the trigger — there is nothing to
 * sequence and no render to cascade.
 *
 * See docs/specs/2026-08-20-chess-policy-value-engine-design.md §9.
 */
export function ChessDarkness() {
  const phase = useExperience((s) => s.phase);
  if (phase !== 'FOCUS_CHESS') return null;

  return (
    <div
      data-testid="chess-darkness"
      aria-hidden
      className="pointer-events-none fixed inset-0 z-20 animate-[chess-darkness_700ms_ease-out_both]"
      style={{
        background:
          'radial-gradient(ellipse 62% 70% at 50% 52%, rgba(9,8,7,0) 0%, rgba(9,8,7,0.18) 55%, rgba(9,8,7,0.55) 100%)',
      }}
    />
  );
}
