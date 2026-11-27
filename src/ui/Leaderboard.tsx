'use client';
import { useEffect, useState } from 'react';
import { BOARDS, formatScore, type BoardId, type ScoreEntry } from '@/lib/leaderboard';

/** Shared board display for every scored event. */
export function Leaderboard({
  board,
  refreshKey = 0,
  limit = 10,
}: {
  board: BoardId;
  /** Bump to re-fetch after a submission. */
  refreshKey?: number;
  limit?: number;
}) {
  const [entries, setEntries] = useState<ScoreEntry[] | null>(null);
  const spec = BOARDS[board];

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/leaderboard/${board}`)
      .then((r) => r.json())
      .then((body) => {
        if (!cancelled && body.ok) setEntries(body.entries as ScoreEntry[]);
      })
      .catch(() => {
        if (!cancelled) setEntries([]);
      });
    return () => {
      cancelled = true;
    };
  }, [board, refreshKey]);

  return (
    <section className="w-full">
      <h3 className="border-b border-white/20 pb-2 font-mono text-[0.65rem] uppercase tracking-[0.22em] text-white/60">
        {spec.label}
      </h3>

      {entries === null && (
        <p className="py-3 font-mono text-xs text-white/40">Loading…</p>
      )}

      {entries?.length === 0 && (
        <p className="py-3 font-mono text-xs text-white/40">
          Nobody has set one yet.
        </p>
      )}

      {entries && entries.length > 0 && (
        <ol className="mt-2">
          {entries.slice(0, limit).map((e, i) => (
            <li
              key={`${e.name}-${e.createdAt}`}
              className="grid grid-cols-[1.6rem_1fr_auto] items-baseline gap-3 py-1 font-mono text-xs"
            >
              <span className="text-white/35">{String(i + 1).padStart(2, '0')}</span>
              <span className="truncate text-white/85">{e.name}</span>
              <span className="text-[var(--bloom)]">
                {formatScore(e.score, spec)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
