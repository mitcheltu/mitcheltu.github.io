'use client';
import { useEffect, useState } from 'react';
import { BOARDS, formatScore, type BoardId, type ScoreEntry } from '@/lib/leaderboard';
import { topScores } from '@/lib/scores';
import { SpinnerIcon, TrophyIcon, WarnIcon } from './icons';

/** Shared board for every scored event: a trophy, then the names and scores. */
export function Leaderboard({
  board,
  refreshKey = 0,
  limit = 8,
  you,
}: {
  board: BoardId;
  /** Bump to re-fetch after a submission. */
  refreshKey?: number;
  limit?: number;
  /** A name to pick out, once it has been posted. */
  you?: string;
}) {
  const [entries, setEntries] = useState<ScoreEntry[] | null>(null);
  const spec = BOARDS[board];

  useEffect(() => {
    let cancelled = false;
    topScores(board, limit)
      .then((list) => { if (!cancelled) setEntries(list); })
      .catch(() => { if (!cancelled) setEntries([]); });
    return () => { cancelled = true; };
  }, [board, refreshKey, limit]);

  return (
    <section className="w-board" aria-label={spec.label}>
      <h3 className="w-row w-dim m-0 text-[10px] font-normal"><TrophyIcon size={16} /> {spec.label}</h3>
      {entries === null && <p className="w-dim m-0 py-2"><SpinnerIcon size={14} /></p>}
      {entries?.length === 0 && <p className="w-dim m-0 py-2">—</p>}
      {entries && entries.length > 0 && (
        <ol>
          {entries.slice(0, limit).map((e, i) => (
            <li key={`${e.name}-${e.createdAt}`} data-you={you !== undefined && e.name === you.trim()}>
              <span>{String(i + 1).padStart(2, '0')}</span>
              <span>{e.name}</span>
              <span>{formatScore(e.score, spec)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** Name and a send button: the one place a score asks you for anything. */
export function PostScore({ onPost, busy, problem, label }: {
  onPost: (name: string) => void;
  busy: boolean;
  /** 'name' when the filter refused it; anything else means it did not go. */
  problem: string | null;
  label: string;
}) {
  const [name, setName] = useState('');
  return (
    <form className="w-row" onSubmit={(e) => { e.preventDefault(); if (name.trim()) onPost(name); }} aria-label={label}>
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={24}
        placeholder="Name"
        aria-label="Your name"
        aria-invalid={problem === 'name'}
        className={`w-input ${problem === 'name' ? 'border-[#ff6b5e]' : ''}`}
      />
      <button type="submit" className="w-hexbtn" data-size="small" disabled={busy || !name.trim()} aria-label="Post">
        {busy ? <SpinnerIcon size={16} /> : <TrophyIcon size={16} />}
      </button>
      {problem && problem !== 'name' && <span className="w-bad" role="alert" aria-label="Not posted, try again" title="Not posted, try again"><WarnIcon size={18} /></span>}
    </form>
  );
}
