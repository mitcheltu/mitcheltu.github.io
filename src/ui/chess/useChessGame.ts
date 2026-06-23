'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ActiveGame } from '@/server/gameTransition';

const POLL_MS = 4000;

export function useChessGame(active: boolean) {
  const [game, setGame] = useState<ActiveGame | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [movedThisLoad, setMovedThisLoad] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/chess/state', { cache: 'no-store' });
      const data = await res.json();
      setGame(data.game);
    } catch {
      /* keep last state */
    }
  }, []);

  useEffect(() => {
    if (!active) return;
    // refresh() only setState()s after its awaited fetch, not synchronously.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh();
    timer.current = setInterval(refresh, POLL_MS);
    return () => { if (timer.current) clearInterval(timer.current); };
  }, [active, refresh]);

  const submit = useCallback(async (uci: string, name: string) => {
    if (!game) return;
    setError(null);
    try {
      const res = await fetch('/api/chess/move', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ply: game.ply, uci, name }),
      });
      const data = await res.json();
      if (data.game) setGame(data.game);
      if (data.ok) setMovedThisLoad(true);
      else setError(data.reason ?? 'Move rejected.');
    } catch {
      setError('Network error — try again.');
    }
  }, [game]);

  return { game, error, movedThisLoad, submit, refresh };
}
