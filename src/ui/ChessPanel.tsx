'use client';
import { useState } from 'react';
import { useExperience } from '@/state/experienceStore';
import { useChessStore } from '@/state/chessStore';
import { sideToMove } from '@/lib/chessGame';

export function ChessPanel() {
  const phase = useExperience((s) => s.phase);
  const viewArchive = useExperience((s) => s.viewArchive);
  const game = useChessStore((s) => s.game);
  const error = useChessStore((s) => s.error);
  const movedThisLoad = useChessStore((s) => s.movedThisLoad);
  const pending = useChessStore((s) => s.pending);
  const submit = useChessStore((s) => s.submit);
  const setPending = useChessStore((s) => s.setPending);
  const [name, setName] = useState('');

  if (phase !== 'CHESS_FOCUS') return null;
  if (!game) {
    return (
      <div className="fixed right-6 top-1/2 z-10 -translate-y-1/2 rounded-2xl bg-black/60 p-6 text-white backdrop-blur">
        Loading game…
      </div>
    );
  }

  const turn = sideToMove(game.fen) === 'w' ? 'White' : 'Black';

  return (
    <aside className="fixed right-6 top-1/2 z-10 flex max-h-[80vh] w-96 -translate-y-1/2 flex-col gap-3 overflow-auto rounded-2xl bg-black/60 p-6 text-white backdrop-blur">
      <h2 className="text-xl font-semibold">Community Game</h2>
      <p className="text-sm text-white/80">
        {game.status === 'active'
          ? `${turn} to move`
          : `Game over — ${game.status}. A new game has started.`}
      </p>

      {pending && (
        <div className="rounded-lg bg-white/5 p-3">
          <p className="mb-2 text-sm">
            Your move: <span className="font-mono">{pending.from} → {pending.to}</span>
          </p>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            maxLength={24}
            className="mb-2 w-full rounded-lg bg-white/10 px-3 py-2 text-white placeholder-white/40 outline-none"
          />
          <div className="flex gap-2">
            <button
              disabled={!name.trim()}
              onClick={() => submit(name)}
              className="rounded-lg bg-emerald-700 px-3 py-2 text-sm enabled:hover:bg-emerald-600 disabled:opacity-40"
            >
              Make move
            </button>
            <button
              onClick={() => setPending(null)}
              className="rounded-lg bg-white/10 px-3 py-2 text-sm hover:bg-white/20"
            >
              Back
            </button>
          </div>
        </div>
      )}

      {!pending && game.status === 'active' && !movedThisLoad && (
        <p className="text-sm text-white/60">Drag a piece to a highlighted square to make your move.</p>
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
