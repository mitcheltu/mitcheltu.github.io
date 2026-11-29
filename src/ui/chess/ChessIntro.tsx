'use client';
import { useEffect, useState } from 'react';
import { useExperience } from '@/state/experienceStore';
import { useMatch, type Color } from '@/state/matchStore';
import { LEVEL_IDS, LEVELS } from '@/engine/levels';
import { ArrowIcon, KingIcon, KnightIcon } from '../icons';

const CHESS_COM = 'https://www.chess.com/member/mitcheltu';

/**
 * Sitting down at the board: pick a side (a white king or a black one), then
 * an opponent. Picking the opponent starts the game, so there is no third
 * button to find. Strength is shown as filled hexagons, not described.
 *
 * See docs/specs/2026-08-20-chess-policy-value-engine-design.md §9.
 */
export function ChessIntro() {
  const phase = useExperience((s) => s.phase);
  const stage = useMatch((s) => s.stage);
  const begin = useMatch((s) => s.begin);
  const preview = useMatch((s) => s.preview);
  const [color, setColor] = useState<Color>('w');
  // Sit on the side you have picked, so the board turns to face you before you play.
  useEffect(() => { if (phase === 'FOCUS_CHESS') preview(color); }, [phase, color, preview]);

  if (phase !== 'FOCUS_CHESS' || stage !== 'SETUP') return null;

  return (
    <div className="w-ui fixed right-6 top-1/2 z-30 max-h-[90vh] -translate-y-1/2 overflow-auto">
      <div className="w-panel w-stack w-[min(21rem,90vw)]">
        <p className="w-row w-title m-0"><KnightIcon size={24} /> Chess</p>
        <p className="m-0 text-[12px] leading-relaxed tracking-normal normal-case text-white/75" style={{ fontFamily: 'var(--font-sans), system-ui, sans-serif' }}>
          You are playing my own chess model: a policy-value network I trained, exported to ONNX and running here in your
          browser with onnxruntime-web. Every level is the same network guiding an AlphaZero-style Monte Carlo tree search
          (MCTS); they differ only in how far it searches and how freely it chooses.
        </p>

        <div className="w-row" role="radiogroup" aria-label="Your side">
          {(['w', 'b'] as const).map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={color === c}
              aria-label={c === 'w' ? 'White (you move first)' : 'Black'}
              onClick={() => setColor(c)}
              className="w-hexbtn"
              data-tone={color === c ? undefined : 'dark'}
              data-on={color === c}
            >
              <KingIcon filled={c === 'b'} size={24} />
            </button>
          ))}
        </div>

        <div className="w-stack gap-2" aria-label="Opponent">
          {LEVEL_IDS.map((id) => {
            const level = LEVELS[id];
            return (
              <button
                key={id}
                type="button"
                onClick={() => begin(color, id)}
                title={level.blurb}
                className="group grid grid-cols-[1fr_auto] items-center gap-x-3 border border-white/20 bg-transparent px-3 py-2 text-left text-white hover:border-[#7ee08a] hover:text-[#7ee08a]"
              >
                <span>{level.label}</span>
                <span className="w-row gap-1" aria-hidden="true">
                  {LEVEL_IDS.map((_, k) => (
                    <span key={k} className="inline-block h-[11px] w-[12px]" style={{ clipPath: 'polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%)', background: k < level.score ? 'currentColor' : '#ffffff30' }} />
                  ))}
                </span>
                <span className="col-span-2 mt-1 text-[11px] leading-snug tracking-normal normal-case text-white/55 group-hover:text-white/75" style={{ fontFamily: 'var(--font-sans), system-ui, sans-serif' }}>
                  {level.detail}
                </span>
              </button>
            );
          })}
        </div>

        {/* Me, at the board. */}
        <a href={CHESS_COM} target="_blank" rel="noopener noreferrer" className="w-chess-me" aria-label="I play chess! My chess.com profile (opens in a new tab)">
          <KingIcon size={22} />
          <span className="w-stack gap-1">
            <span>I play Chess!</span>
            <span className="w-dim text-[10px] normal-case tracking-normal">chess.com/member/mitcheltu</span>
          </span>
          <ArrowIcon size={18} turn={-45} />
        </a>
      </div>
    </div>
  );
}
