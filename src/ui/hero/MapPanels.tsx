'use client';

import dynamic from 'next/dynamic';
import { careerStops, projectStops, type CareerStop, type GraphicKind, type ProjectStop } from '@/data/showcase';
import { HouseGraphic, MathnasiumGraphic, NimbusGraphic, WearableGraphic } from './graphics/svgGraphics';

const CarViewer = dynamic(() => import('./graphics/CarViewer'), { ssr: false, loading: () => <div className="ph-car ph-car-loading" aria-hidden="true" /> });

function Graphic({ kind }: { kind: GraphicKind }) {
  switch (kind) {
    case 'car3d': return <CarViewer />;
    case 'wearable': return <WearableGraphic />;
    case 'nimbus': return <NimbusGraphic />;
    case 'house': return <HouseGraphic />;
    case 'mathnasium': return <MathnasiumGraphic />;
  }
}

const pad = (n: number) => String(n).padStart(2, '0');

function Stack({ items }: { items: string[] }) {
  return (
    <ul className="ph-stack" aria-label="Tech stack">
      {items.map((s) => <li key={s}>{s}</li>)}
    </ul>
  );
}

/** Every project at once: number, title and the keywords underneath. A row opens its page. */
export function ProjectList({ onOpen }: { onOpen: (index: number) => void }) {
  return (
    <section className="ph-card ph-plist" aria-labelledby="projects-title">
      <h2 id="projects-title" className="ph-card-kicker ph-in" style={{ animationDelay: '0.05s' }}>Projects — {projectStops.length} builds</h2>
      <ol className="ph-plist-list">
        {projectStops.map((p, i) => (
          <li key={p.id} className="ph-in" style={{ animationDelay: `${0.1 + i * 0.07}s` }}>
            <button type="button" className="ph-plist-row" data-project={i} onClick={() => onOpen(i)}>
              <span className="ph-plist-num" aria-hidden="true">{pad(i + 1)}</span>
              <span className="ph-plist-main">
                <span className="ph-plist-head">
                  <span className="ph-plist-title">{p.title}</span>
                  <span className="ph-plist-kicker">{p.kicker} · {p.period}</span>
                </span>
                <span className="ph-plist-stack">{p.stack.map((s) => <span key={s}>{s}</span>)}</span>
              </span>
              <span className="ph-row-go" aria-hidden="true"><Chevron turn={0} /></span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function ProjectCard({ stop, n, total, onBack }: { stop: ProjectStop; n: number; total: number; onBack: () => void }) {
  return (
    <article className="ph-card ph-project" aria-labelledby={`p-${stop.id}`}>
      <button type="button" className="ph-back ph-in" style={{ animationDelay: '0.02s' }} onClick={onBack}>
        <Chevron turn={180} /> All projects
      </button>
      <div className="ph-card-text">
        <p className="ph-card-kicker ph-in" style={{ animationDelay: '0.05s' }}>{pad(n)} / {pad(total)} — {stop.kicker} · {stop.period}</p>
        <h2 id={`p-${stop.id}`} className="ph-card-title ph-in" style={{ animationDelay: '0.12s' }}>{stop.title}</h2>
        <ul className="ph-stats ph-in" style={{ animationDelay: '0.2s' }} aria-label="Key numbers">
          {stop.stats.map((s) => <li key={s.label}><strong>{s.value}</strong><span>{s.label}</span></li>)}
        </ul>
        <p className="ph-card-body ph-in" style={{ animationDelay: '0.26s' }}>{stop.summary}</p>
        <div className="ph-in" style={{ animationDelay: '0.32s' }}><Stack items={stop.stack} /></div>
        <p className="ph-card-links ph-in" style={{ animationDelay: '0.4s' }}>
          {stop.links.map((l) => <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer">{l.label} ↗</a>)}
        </p>
      </div>
      <div className="ph-card-art ph-in" style={{ animationDelay: '0.18s' }}>
        <Graphic kind={stop.graphic} />
      </div>
    </article>
  );
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Sep 2024" → months since year 0; "Present" → this month. */
export function monthIndex(s: string, now: Date): number {
  if (/present/i.test(s)) return now.getFullYear() * 12 + now.getMonth();
  const [m, y] = s.split(' ');
  return Number(y) * 12 + Math.max(0, MONTHS.indexOf(m));
}

function hexPath(x: number, y: number, r: number): string {
  let d = '';
  for (let k = 0; k < 6; k++) {
    const a = (Math.PI / 3) * k - Math.PI / 2;
    d += `${k ? 'L' : 'M'}${(x + r * Math.cos(a)).toFixed(2)} ${(y + r * Math.sin(a)).toFixed(2)}`;
  }
  return `${d}Z`;
}

/** One hexagon per month: filled while the role ran, outlined after today if it is still to come. */
function CareerCalendar({ stop }: { stop: CareerStop }) {
  const now = new Date();
  const nowM = now.getFullYear() * 12 + now.getMonth();
  const a = monthIndex(stop.start, now), b = monthIndex(stop.end, now);
  const first = 2024, last = Math.max(now.getFullYear(), Math.floor(b / 12));
  const years = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  const cw = 19, rh = 25, x0 = 44, y0 = 30;
  let filled = '', planned = '', empty = '', future = '';
  years.forEach((y, row) => {
    for (let m = 0; m < 12; m++) {
      const k = y * 12 + m, x = x0 + m * cw + (row & 1) * (cw / 2), yy = y0 + row * rh;
      const d = hexPath(x, yy, 9.4);
      if (k >= a && k <= b && k <= nowM) filled += d;
      else if (k >= a && k <= b) planned += d;
      else if (k > nowM) future += d;
      else empty += d;
    }
  });
  const h = y0 + years.length * rh + 6;
  return (
    <svg viewBox={`0 0 ${x0 + 12 * cw + 14} ${h}`} className="ph-g ph-cal" role="img" aria-label={`${stop.start} to ${stop.end}, month by month`}>
      {MONTHS.map((m, i) => <text key={m} x={x0 + i * cw} y="12" textAnchor="middle" className="ph-g-label">{m[0]}</text>)}
      {years.map((y, row) => <text key={y} x="0" y={y0 + row * rh + 4} className="ph-g-label">{y}</text>)}
      <path d={empty} className="ph-g-hollow" />
      <path d={future} className="ph-g-faint" />
      <path d={planned} className="ph-g-planned" />
      <path d={filled} className="ph-g-fill ph-cal-fill" />
    </svg>
  );
}

const LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "Sep 2024" → "September 2024"; "Present" stays. */
export function monthInWords(s: string): string {
  const [m, y] = s.split(' ');
  const i = MONTHS.indexOf(m);
  return i < 0 || !y ? s : `${LONG[i]} ${y}`;
}

/** "Jul 2026" + "Oct 2026" → "July – October 2026"; otherwise both dates in full. */
export function spanInWords(start: string, end: string): string {
  const a = monthInWords(start), b = monthInWords(end);
  const [am, ay] = a.split(' '), [bm, by] = b.split(' ');
  return ay && ay === by ? `${am} – ${bm} ${by}` : `${a} – ${b}`;
}

/** A pixel chevron pointing right, turned by `turn` degrees. */
export function Chevron({ turn }: { turn: number }) {
  return (
    <svg viewBox="0 0 20 32" width="20" height="32" aria-hidden="true" style={turn ? { transform: `rotate(${turn}deg)` } : undefined}>
      <path d="M2 2h4v4H2zM6 6h4v4H6zM10 10h4v4h-4zM14 14h4v4h-4zM10 18h4v4h-4zM6 22h4v4H6zM2 26h4v4H2z" />
    </svg>
  );
}

/** Where in the panel the clicked row sat, so its full page can open out of it. */
export interface ExpandFrom { top: number; bottom: number }

const newestFirst = careerStops.map((stop, index) => ({ stop, index })).reverse();

/** Every role at once: a vertical timeline of dates and titles, newest first. */
export function CareerList({ onOpen }: { onOpen: (index: number, from: ExpandFrom) => void }) {
  const open = (index: number, el: HTMLElement) => {
    const panel = el.closest('.ph-panel')?.getBoundingClientRect(), row = el.getBoundingClientRect();
    onOpen(index, panel ? { top: Math.max(0, row.top - panel.top), bottom: Math.max(0, panel.bottom - row.bottom) } : { top: 0, bottom: 0 });
  };
  return (
    <section className="ph-card ph-career" aria-labelledby="career-title">
      <h2 id="career-title" className="ph-card-kicker ph-in" style={{ animationDelay: '0.05s' }}>Experience — newest first</h2>
      <ol className="ph-career-list">
        {newestFirst.map(({ stop, index }, k) => (
          <li key={stop.id} className="ph-in" style={{ animationDelay: `${0.1 + k * 0.07}s` }} data-now={stop.end === 'Present' || undefined}>
            <button type="button" className="ph-career-row" data-role={index} onClick={(e) => open(index, e.currentTarget)}>
              <span className="ph-career-mark" aria-hidden="true" />
              <span className="ph-career-date">{spanInWords(stop.start, stop.end)}</span>
              <span className="ph-career-title">
                <span className="ph-career-role">{stop.role}</span>
                <span className="ph-career-org">{stop.org}</span>
              </span>
              <span className="ph-row-go" aria-hidden="true"><Chevron turn={0} /></span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** One role's full page, opened out of its row in the list. */
export function CareerCard({ stop, from, onBack }: { stop: CareerStop; from: ExpandFrom; onBack: () => void }) {
  return (
    <article className="ph-card ph-expand" aria-labelledby={`c-${stop.id}`} style={{ '--from-top': `${from.top}px`, '--from-bottom': `${from.bottom}px` } as React.CSSProperties}>
      <div className="ph-card-text">
        <button type="button" className="ph-back" onClick={onBack} autoFocus>
          <Chevron turn={180} /> All experience
        </button>
        <p className="ph-card-date ph-in" style={{ animationDelay: '0.36s' }}>{spanInWords(stop.start, stop.end)} · {stop.place}</p>
        <h2 id={`c-${stop.id}`} className="ph-card-title ph-title-sans ph-in" style={{ animationDelay: '0.42s' }}>{stop.role}</h2>
        <p className="ph-card-org ph-in" style={{ animationDelay: '0.46s' }}>{stop.org}</p>
        <p className="ph-card-body ph-in" style={{ animationDelay: '0.52s' }}>{stop.summary}</p>
        <div className="ph-in" style={{ animationDelay: '0.58s' }}><Stack items={stop.stack} /></div>
      </div>
      <div className="ph-card-art ph-in" style={{ animationDelay: '0.48s' }}>
        <CareerCalendar stop={stop} />
      </div>
    </article>
  );
}
