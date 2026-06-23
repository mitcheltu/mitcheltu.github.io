'use client';
import { useState } from 'react';
import { useExperience } from '@/state/experienceStore';
import { useChessGame } from './chess/useChessGame';
import { legalMoves, sideToMove } from '@/lib/chessGame';

export function ChessPanel() {
  const phase = useExperience((s) => s.phase);
  const viewArchive = useExperience((s) => s.viewArchive);
  const active = phase === 'CHESS_FOCUS';
  const { game, error, movedThisLoad, submit } = useChessGame(active);
  const [name, setName] = useState('');

  if (!active) return null;
  if (!game) {
    return (
      <div className="fixed right-6 top-1/2 z-10 -translate-y-1/2 rounded-2xl bg-black/60 p-6 text-white backdrop-blur">
        Loading game…
      </div>
    );
  }

  const turn = sideToMove(game.fen) === 'w' ? 'White' : 'Black';
  const moves = game.status === 'active' ? legalMoves(game.fen) : [];

  return (
    <aside className="fixed right-6 top-1/2 z-10 flex max-h-[80vh] w-96 -translate-y-1/2 flex-col gap-3 overflow-auto rounded-2xl bg-black/60 p-6 text-white backdrop-blur">
      <h2 className="text-xl font-semibold">Community Game</h2>
      <p className="text-sm text-white/80">
        {game.status === 'active'
          ? `${turn} to move`
          : `Game over — ${game.status}. A new game has started.`}
      </p>

      {game.status === 'active' && !movedThisLoad && (
        <>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            maxLength={24}
            className="rounded-lg bg-white/10 px-3 py-2 text-white placeholder-white/40 outline-none"
          />
          <div className="grid grid-cols-4 gap-1">
            {moves.map((m) => (
              <button
                key={m.uci}
                disabled={!name.trim()}
                onClick={() => submit(m.uci, name)}
                className="rounded bg-emerald-800/70 px-2 py-1 text-sm enabled:hover:bg-emerald-700 disabled:opacity-40"
              >
                {m.san}
              </button>
            ))}
          </div>
        </>
      )}
      {movedThisLoad && (
        <p className="text-sm text-emerald-300">Move submitted — reload to play again later.</p>
      )}
      {error && <p className="text-sm text-red-300">{error}</p>}

      <div>
        <h3 className="mb-1 text-sm font-semibold text-white/70">Moves</h3>
        <ol className="text-xs text-white/70">
          {game.moves.map((m) => (
            <li key={m.ply}>{m.ply + 1}. {m.san} — <span className="text-white/50">{m.playerName}</span></li>
          ))}
        </ol>
      </div>

      <button onClick={viewArchive} className="self-start text-sm text-emerald-300 hover:underline">
        Past games →
      </button>
    </aside>
  );
}
