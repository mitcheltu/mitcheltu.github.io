'use client';
import { useEffect, useState } from 'react';
import { useExperience } from '@/state/experienceStore';
import type { ArchivedGame } from '@/server/gameTransition';

export function ChessArchive() {
  const phase = useExperience((s) => s.phase);
  const [games, setGames] = useState<ArchivedGame[]>([]);

  useEffect(() => {
    if (phase !== 'CHESS_ARCHIVE') return;
    fetch('/api/chess/archive', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setGames(d.games ?? []))
      .catch(() => setGames([]));
  }, [phase]);

  if (phase !== 'CHESS_ARCHIVE') return null;
  return (
    <aside className="fixed right-6 top-1/2 z-10 max-h-[80vh] w-96 -translate-y-1/2 overflow-auto rounded-2xl bg-black/60 p-6 text-white backdrop-blur">
      <h2 className="text-xl font-semibold">Past games</h2>
      {games.length === 0 && <p className="mt-2 text-sm text-white/60">No finished games yet.</p>}
      <ul className="mt-3 flex flex-col gap-2">
        {games.map((g) => (
          <li key={g.id} className="rounded-lg bg-white/5 p-3 text-sm">
            <div className="font-medium capitalize">{g.result}</div>
            <div className="text-white/60">
              {g.plyCount} plies · {new Date(g.finishedAt).toLocaleDateString()}
            </div>
            <ol className="mt-1 text-xs text-white/50">
              {g.moves.map((m) => <span key={m.ply}>{m.san} </span>)}
            </ol>
          </li>
        ))}
      </ul>
    </aside>
  );
}
