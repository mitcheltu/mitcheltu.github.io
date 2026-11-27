'use client';
import dynamic from 'next/dynamic';
import { createPortal } from 'react-dom';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
const World = dynamic(() => import('@/scene/WorldExperience'), { ssr: false, loading: () => <div className="crt-boot" role="status">Starting…<span /></div> });
const rows = ['esc 1 2 3 4 5 6 7 8 9 0 − =', 'tab Q W E R T Y U I O P [ ]', 'caps A S D F G H J K L ; ↵', 'shift Z X C V B N M , . shift', 'ctrl alt space alt ← ↓ ↑ →'];
function Peripherals() {
  return <div className="retro-peripherals" aria-hidden="true">
    <div className="retro-keyboard">{rows.map((row, i) => <div className="retro-key-row" key={i}>{row.split(' ').map((key, j) => <span key={j} className={key === 'space' ? 'retro-space' : key.length > 1 ? 'retro-wide' : ''}>{key === 'space' ? '' : key}</span>)}</div>)}</div>
    <div className="retro-mouse"><i /><span /></div>
  </div>;
}
function Housing({ children, powered = false }: { children?: React.ReactNode; powered?: boolean }) {
  return <>
    <div className="crt-top" aria-hidden="true" /><div className="crt-side" aria-hidden="true"><i /></div>
    <div className="crt-face"><div className="crt-inset"><div className="crt-glass">{children}</div></div>
      <div className="crt-bezel" aria-hidden="true"><span className="crt-badge">MT / 95</span><span className="crt-vents" /><span className={powered ? 'crt-led is-on' : 'crt-led'} /><span className="crt-power">⏻</span></div>
    </div>
  </>;
}
export function ComputerDesk() {
  const trigger = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [awake, setAwake] = useState(false);
  const [origin, setOrigin] = useState<CSSProperties>({});
  const launch = () => {
    const rect = trigger.current?.getBoundingClientRect();
    if (rect) setOrigin({ '--zoom-x': rect.left + rect.width / 2 - window.innerWidth / 2 + 'px', '--zoom-y': rect.top + rect.height * .4 - window.innerHeight / 2 + 'px', '--zoom-scale': Math.min(.7, rect.width / window.innerWidth) } as CSSProperties);
    setAwake(true); setOpen(true);
  };
  useEffect(() => {
    if (!open) return;
    const powerButton = trigger.current;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // The rest of the portfolio is inert while the enlarged monitor is open.
    const main = powerButton?.closest('main');
    const wasInert = main?.inert ?? false;
    if (main) main.inert = true;
    closeButton.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.pointerLockElement) setOpen(false);
      if (event.key === 'Tab') {
        const nodes = Array.from(document.querySelectorAll<HTMLElement>('.computer-viewer button, .computer-viewer [tabindex="0"], .computer-viewer a[href], .computer-viewer input')).filter(node => node.getClientRects().length);
        const first = nodes[0], last = nodes[nodes.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    const visibility = () => setAwake(!document.hidden);
    window.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', visibility);
      if (document.pointerLockElement) document.exitPointerLock();
      document.body.style.overflow = oldOverflow;
      if (main) main.inert = wasInert;
      powerButton?.focus({ preventScroll: true });
    };
  }, [open]);
  return <section className="retro-computer-section" aria-label="Interactive desktop computer">
    <div className="retro-plinth" aria-hidden="true" />
    <button ref={trigger} type="button" className="retro-computer-trigger" aria-label="Turn on the computer" aria-haspopup="dialog" onClick={launch}>
      <div className="retro-computer"><div className="crt-monitor"><Housing><div className="crt-off" /></Housing></div><div className="crt-pedestal" /><Peripherals /></div>
    </button>
    {open && createPortal(<div className="computer-viewer" role="dialog" aria-modal="true" aria-label="Computer monitor — interactive forest" data-computer-desk style={origin}>
      <button ref={closeButton} className="computer-close" aria-label="Turn off computer and return to portfolio" onClick={() => setOpen(false)}>×</button>
      <div className="viewer-monitor crt-monitor"><Housing powered>
        <div ref={screen} className="monitor-screen" tabIndex={0} aria-label="Interactive forest. Click to look, WASD to walk, Escape to release the mouse." onPointerDown={event => event.currentTarget.focus()}><World embedded active={awake} /></div>
        <div className="crt-power-on" aria-hidden="true" />
      </Housing></div>
    </div>, document.body)}
  </section>;
}
