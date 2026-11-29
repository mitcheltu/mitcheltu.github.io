'use client';
import { useCallback, useEffect, useState } from 'react';
import { Leaderboard, PostScore } from './Leaderboard';
import { useExperience } from '@/state/experienceStore';
import { CATCH_GUARD, useFishing, type LostReason } from '@/state/fishingStore';
import { BITE_WINDOW, castPower, FISH_MAX, FISH_MIN, SPECIES, TENSION_HIGH, TENSION_SLACK, type Fish } from '@/scene/fishing';
import { postScore } from '@/lib/scores';
import { AgainIcon, BobberIcon, CheckIcon, FishIcon, ReelIcon, RodIcon, SnapIcon } from './icons';

// The fishing HUD. One button does everything, as does E (or Space):
//   hold and release to cast (the power meter swings while you hold),
//   tap when the bobber goes under to strike,
//   hold to reel, let go to ease off — keep the tension marker in the green.
// What went wrong, when something does, is one word and an icon.

const LOST: Record<LostReason, string> = {
  snapped: 'Snapped',
  escaped: 'Got away',
  spooked: 'Too soon',
  stolen: 'Bait taken',
  flop: 'Too short',
};

/** The hexagon pips for every species: filled in once you have caught one. */
function Journal({ caught }: { caught: string[] }) {
  return (
    <div className="w-fish-journal" aria-label={`Caught ${caught.length} of ${SPECIES.length} kinds`}>
      {SPECIES.map((s) => (
        <span key={s.id} title={caught.includes(s.id) ? s.name : '?'} style={caught.includes(s.id) ? { background: s.color } : undefined} data-on={caught.includes(s.id)} />
      ))}
    </div>
  );
}

export function FishingHUD() {
  const phase = useExperience((s) => s.phase);
  const status = useFishing((s) => s.status);
  const fish = useFishing((s) => s.fish);
  const lost = useFishing((s) => s.lost);
  const journal = useFishing((s) => s.journal);
  const reeling = useFishing((s) => s.reeling);
  const fresh = useFishing((s) => s.fresh);
  // A fresh catch can't be put away straight off; this fills as the guard runs out.
  const guard = useFishing((s) => (s.status === 'caught' ? Math.min(1, Math.round(((s.clock - s.since) / CATCH_GUARD) * 20) / 20) : 1));
  // Live values, only while they matter, so the HUD does not re-render every frame otherwise.
  const power = useFishing((s) => (s.status === 'winding' ? Math.round(castPower(s.clock - s.since) * 40) / 40 : 0));
  const bite = useFishing((s) => !!s.plan && s.status === 'waiting' && s.clock - s.since >= s.plan.bite && s.clock - s.since <= s.plan.bite + BITE_WINDOW);
  const tension = useFishing((s) => (s.fight && s.status === 'hooked' ? Math.round(s.fight.tension * 60) / 60 : 0));
  const distance = useFishing((s) => (s.fight && s.status === 'hooked' ? Math.round(s.fight.distance * 60) / 60 : 1));
  const surging = useFishing((s) => s.status === 'hooked' && (s.fight?.surge ?? 0) > 0);
  const begin = useFishing((s) => s.begin);
  const exit = useFishing((s) => s.exit);
  const press = useFishing((s) => s.press);
  const release = useFishing((s) => s.release);
  const dismiss = useFishing((s) => s.dismiss);

  // Posting the catch. The outcome is kept against the fish it belongs to, so
  // landing a new one clears it by derivation rather than by an effect.
  const [posting, setPosting] = useState(false);
  const [result, setResult] = useState<{ fish: Fish; error: string | null; name: string } | null>(null);
  const [refresh, setRefresh] = useState(0);
  const forThisFish = fish && result?.fish === fish ? result : null;
  const posted = forThisFish !== null && forThisFish.error === null;

  const postCatch = useCallback(async (name: string) => {
    const current = useFishing.getState().fish;
    if (!current || posting) return;
    setPosting(true);
    const outcome = await postScore('biggest-catch', name, current.size);
    setResult({ fish: current, error: outcome.ok ? null : outcome.reason, name });
    if (outcome.ok) setRefresh((r) => r + 1);
    setPosting(false);
  }, [posting]);

  // Arrive at the pond: rod in hand. Leave: put it away.
  useEffect(() => {
    if (phase === 'FOCUS_POND' && useFishing.getState().status === 'idle') begin();
    if (phase !== 'FOCUS_POND' && useFishing.getState().status !== 'idle') exit();
  }, [phase, begin, exit]);

  // E or Space: down and up, so holding means something.
  useEffect(() => {
    if (phase !== 'FOCUS_POND') return;
    const typing = (e: KeyboardEvent) => !!(e.target as Element | null)?.closest?.('input, textarea');
    const isAction = (e: KeyboardEvent) => e.code === 'KeyE' || e.code === 'Space';
    const down = (e: KeyboardEvent) => { if (!isAction(e) || typing(e)) return; e.preventDefault(); if (!e.repeat) press(); };
    const up = (e: KeyboardEvent) => { if (!isAction(e) || typing(e)) return; e.preventDefault(); release(); };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, [phase, press, release]);

  if (phase !== 'FOCUS_POND') return null;

  const label =
    status === 'ready' ? 'Hold to cast' :
    status === 'winding' ? 'Let go to cast' :
    status === 'waiting' ? (bite ? 'Strike now' : 'Wait for the bite') :
    status === 'hooked' ? 'Hold to reel' : '';
  const icon =
    status === 'hooked' ? <ReelIcon size={30} className={reeling ? 'w-spin' : ''} /> :
    status === 'waiting' || status === 'flying' ? (bite ? <span className="w-fish-bang">!</span> : <BobberIcon size={30} />) :
    <RodIcon size={30} />;

  return (
    <div className="w-ui">
      {/* The meters sit over the one button. */}
      <div className="w-fish-controls" data-away={status === 'caught'}>
        {status === 'winding' && (
          <div className="w-fish-power" aria-label={`Power ${Math.round(power * 100)}%`}>
            <i style={{ height: `${power * 100}%` }} data-far={power > 0.75} />
          </div>
        )}
        {status === 'hooked' && (
          <div className="w-fish-fight" data-surge={surging}>
            <div className="w-fish-reelin" aria-label="How far out the fish is">
              <RodIcon size={16} />
              <span><i style={{ left: `${Math.min(1, distance) * 100}%` }}><FishIcon size={18} /></i></span>
            </div>
            <div className="w-fish-tension" aria-label={`Line tension ${Math.round(tension * 100)}%`}>
              <span className="slack" style={{ width: `${TENSION_SLACK * 100}%` }} />
              <span className="good" style={{ left: `${TENSION_SLACK * 100}%`, width: `${(TENSION_HIGH - TENSION_SLACK) * 100}%` }} />
              <span className="high" style={{ left: `${TENSION_HIGH * 100}%` }} />
              <i style={{ left: `${tension * 100}%` }} data-warn={tension > TENSION_HIGH || tension < TENSION_SLACK} />
            </div>
          </div>
        )}
        {status === 'lost' && lost && (
          <p className="w-fish-lost w-bad" role="status">
            {lost === 'snapped' ? <SnapIcon size={26} /> : <FishIcon size={26} />} {LOST[lost]}
          </p>
        )}
        <button
          type="button"
          className="w-hexbtn w-fish-action"
          data-size="big"
          data-bite={bite}
          aria-label={`${label} (E)`}
          title={`${label} (E)`}
          disabled={status === 'flying' || status === 'lost'}
          onPointerDown={(e) => { e.preventDefault(); press(); }}
          onPointerUp={() => release()}
          onPointerLeave={() => { if (useFishing.getState().status === 'winding' || useFishing.getState().reeling) release(); }}
        >
          {icon}
        </button>
        <span className="w-key" data-tone="dark">E</span>
      </div>

      {/* The catch: a popup that stays until you put it away. */}
      {status === 'caught' && fish && (
        <div className="w-fish-catch" role="dialog" aria-modal="false" aria-label={`Caught a ${fish.species.name}, ${fish.size.toFixed(1)} inches`}>
          <div className="w-panel w-stack fish-gauge">
            <p className="w-fish-catch-title m-0">Caught!</p>
            <p className="w-row m-0 justify-center" style={{ color: fish.species.color }}>
              <FishIcon size={22} /> {fish.species.name}
              {fresh && <span className="w-fish-new">New</span>}
            </p>
            <p className="w-big w-good m-0">{fish.size.toFixed(1)}″</p>
            <div className="gauge-row">
              <div className="gauge-bar">
                <div className="gauge-fill" style={{ height: `${fish.fraction * 100}%` }} />
                <div className="gauge-marker" style={{ bottom: `${fish.fraction * 100}%` }} />
              </div>
              <div className="gauge-scale"><span>{FISH_MAX}″</span><span>{FISH_MIN}″</span></div>
            </div>
            {!posted && <PostScore label="Post this catch" busy={posting} problem={forThisFish?.error ?? null} onPost={(name) => void postCatch(name)} />}
            {posted && <p className="w-row w-good m-0 justify-center"><CheckIcon /></p>}
            <button type="button" className="w-fish-again" onClick={dismiss} disabled={guard < 1} aria-label="Keep fishing (E)" style={{ '--guard': guard } as React.CSSProperties}>
              <AgainIcon size={16} /> Keep fishing <span className="w-key" data-tone="dark">E</span>
            </button>
          </div>
        </div>
      )}

      <aside className="w-panel w-stack fixed bottom-6 left-6 z-20 w-72">
        <Journal caught={journal} />
        <Leaderboard board="biggest-catch" refreshKey={refresh} you={forThisFish?.name} />
      </aside>
    </div>
  );
}
