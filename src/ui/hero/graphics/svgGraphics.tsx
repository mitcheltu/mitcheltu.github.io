/**
 * Small monochrome illustrations for the project panels: black on the white
 * panel, built from the same squares and hexagons as the field. Motion is SMIL
 * or CSS and stops under prefers-reduced-motion (see globals.css).
 */

import { asset } from '@/lib/asset';

function hex(x: number, y: number, r: number): string {
  let d = '';
  for (let k = 0; k < 6; k++) {
    const a = (Math.PI / 3) * k - Math.PI / 2;
    d += `${k ? 'L' : 'M'}${(x + r * Math.cos(a)).toFixed(2)} ${(y + r * Math.sin(a)).toFixed(2)}`;
  }
  return `${d}Z`;
}

/* ---------------------------------------------------------------- NIMBUS */

// MediaPipe's 21 hand landmarks: an open hand, then the ASL sign for "I love you".
const OPEN = [[50, 110], [36, 100], [26, 88], [19, 77], [13, 67], [38, 70], [35, 52], [33, 40], [32, 29], [50, 68], [50, 48], [50, 35], [50, 23], [61, 71], [64, 53], [66, 41], [67, 31], [71, 77], [77, 63], [80, 54], [83, 46]];
const ILY = [[50, 110], [36, 100], [24, 92], [14, 86], [5, 81], [38, 70], [35, 52], [33, 40], [32, 29], [50, 68], [51, 58], [50, 66], [49, 74], [61, 71], [63, 61], [62, 69], [60, 76], [71, 77], [77, 63], [80, 54], [83, 46]];
const BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];
const SIGN = { dur: '4.2s', keyTimes: '0;0.3;0.45;0.85;1' };
const seq = (a: number, b: number) => `${a};${a};${b};${b};${a}`;

export function NimbusGraphic() {
  const bars = Array.from({ length: 13 }, (_, i) => i);
  return (
    <svg viewBox="0 0 320 180" className="ph-g" role="img" aria-label="A tracked hand signing “I love you”, turned into speech">
      <g transform="translate(18 28)">
        {BONES.map(([a, b], i) => (
          <line key={i} x1={OPEN[a][0]} y1={OPEN[a][1]} x2={OPEN[b][0]} y2={OPEN[b][1]} className="ph-g-line">
            <animate attributeName="x1" values={seq(OPEN[a][0], ILY[a][0])} dur={SIGN.dur} keyTimes={SIGN.keyTimes} repeatCount="indefinite" />
            <animate attributeName="y1" values={seq(OPEN[a][1], ILY[a][1])} dur={SIGN.dur} keyTimes={SIGN.keyTimes} repeatCount="indefinite" />
            <animate attributeName="x2" values={seq(OPEN[b][0], ILY[b][0])} dur={SIGN.dur} keyTimes={SIGN.keyTimes} repeatCount="indefinite" />
            <animate attributeName="y2" values={seq(OPEN[b][1], ILY[b][1])} dur={SIGN.dur} keyTimes={SIGN.keyTimes} repeatCount="indefinite" />
          </line>
        ))}
        {OPEN.map(([x, y], i) => (
          <rect key={i} x={x - 3} y={y - 3} width="6" height="6" className="ph-g-fill">
            <animate attributeName="x" values={seq(x - 3, ILY[i][0] - 3)} dur={SIGN.dur} keyTimes={SIGN.keyTimes} repeatCount="indefinite" />
            <animate attributeName="y" values={seq(y - 3, ILY[i][1] - 3)} dur={SIGN.dur} keyTimes={SIGN.keyTimes} repeatCount="indefinite" />
          </rect>
        ))}
      </g>
      <text x="64" y="166" className="ph-g-label" textAnchor="middle">MediaPipe · 15 ms</text>
      <path d="M128 92 H176 M168 84 L176 92 L168 100" className="ph-g-line" />
      <g transform="translate(196 92)">
        {bars.map((i) => (
          <rect key={i} x={i * 9} y={-26} width="6" height="52" className="ph-g-fill ph-g-bar" style={{ animationDelay: `${(i * 0.13) % 0.9}s` }} />
        ))}
      </g>
      <text x="252" y="40" className="ph-g-label ph-g-strong" textAnchor="middle">
        “I love you”
        <animate attributeName="opacity" values="0;0;1;1;0" dur={SIGN.dur} keyTimes="0;0.42;0.5;0.85;1" repeatCount="indefinite" />
      </text>
      <text x="252" y="166" className="ph-g-label" textAnchor="middle">Bedrock + Polly · &lt;1.5 s</text>
    </svg>
  );
}

/* -------------------------------------------------------- House Advantage */

const PRICES = (() => {
  let s = 7, v = 60;
  const out: number[] = [];
  for (let i = 0; i < 46; i++) {
    s = (s * 16807) % 2147483647;
    v += ((s / 2147483647) - 0.47) * 7 + (i > 30 && i < 38 ? 3.2 : 0);
    out.push(Math.max(18, Math.min(112, v)));
  }
  return out;
})();

export function HouseGraphic() {
  const x = (i: number) => 12 + i * 4.0, y = (v: number) => 132 - v;
  // A stepped line, like the field: each day moves across, then up or down.
  const line = `M${x(0)} ${y(PRICES[0]).toFixed(1)}` + PRICES.slice(1).map((v, i) => `H${x(i + 1).toFixed(1)}V${y(v).toFixed(1)}`).join('');
  const trades = [6, 15, 29, 40];
  const flagged = 29;
  return (
    <svg viewBox="0 0 320 180" className="ph-g" role="img" aria-label="A stock price chart with one congressional trade flagged as severe, and a two-model severity quadrant">
      <path d="M12 140 H206" className="ph-g-dim" />
      <path d={line} className="ph-g-line" />
      {trades.map((i) => (
        <rect key={i} x={x(i) - 4} y={y(PRICES[i]) - 4} width="8" height="8" className={i === flagged ? 'ph-g-fill' : 'ph-g-hollow'} />
      ))}
      <path d={hex(x(flagged), y(PRICES[flagged]), 13)} className="ph-g-line ph-g-pulse" style={{ transformOrigin: `${x(flagged)}px ${y(PRICES[flagged])}px` }} />
      <text x={x(flagged)} y={y(PRICES[flagged]) - 20} textAnchor="middle" className="ph-g-label ph-g-strong">SEVERE</text>
      <text x="12" y="160" className="ph-g-label">STOCK Act trades, before a committee vote</text>

      <g transform="translate(228 34)">
        <rect x="0" y="0" width="80" height="80" className="ph-g-dim" />
        <path d="M40 0 V80 M0 40 H80" className="ph-g-dim" />
        <rect x="41" y="1" width="38" height="38" className="ph-g-tint" />
        {[[12, 60], [22, 52], [30, 66], [56, 62], [16, 22], [62, 50]].map(([px, py], i) => <rect key={i} x={px - 2.5} y={py - 2.5} width="5" height="5" className="ph-g-fill" />)}
        <rect x="62" y="12" width="7" height="7" className="ph-g-fill ph-g-blink" />
        <text x="40" y="96" textAnchor="middle" className="ph-g-label">vs Congress →</text>
        <text x="40" y="-8" textAnchor="middle" className="ph-g-label">↑ vs investors</text>
      </g>
    </svg>
  );
}

/* ------------------------------------------------------------ Mathnasium */

export function MathnasiumGraphic() {
  return (
    <svg viewBox="0 0 320 180" className="ph-g" role="img" aria-label="A browser extension reading the integral of x squared e to the x from 0 to 1 with OCR and suggesting integration by parts">
      <rect x="10" y="10" width="300" height="160" className="ph-g-line" />
      <path d="M10 30 H310" className="ph-g-line" />
      {[22, 34, 46].map((cx) => <rect key={cx} x={cx - 3} y="17" width="6" height="6" className="ph-g-fill" />)}
      <rect x="276" y="15" width="26" height="10" className="ph-g-fill" />
      {/* ∫₀¹ x²eˣ dx, set by hand: the integral sign is a path and the powers and limits are small raised
          text, each pinned to an exact width (textLength) so the crop marks frame it, centred, whatever the font. */}
      <path d="M92 98 c3 2 6 0 7 -5 l6 -34 c1 -5 4 -7 7 -5" className="ph-g-line ph-g-integral" />
      <text x="114" y="60" className="ph-g-math-small">1</text>
      <text x="99" y="104" className="ph-g-math-small">0</text>
      <text x="124" y="88" textLength="16" lengthAdjust="spacingAndGlyphs" className="ph-g-math">x</text>
      <text x="141" y="74" className="ph-g-math-small">2</text>
      <text x="152" y="88" textLength="16" lengthAdjust="spacingAndGlyphs" className="ph-g-math">e</text>
      <text x="169" y="74" className="ph-g-math-small">x</text>
      <text x="186" y="88" textLength="42" lengthAdjust="spacingAndGlyphs" className="ph-g-math">dx</text>
      <path d="M86 50 h-8 v8 M234 50 h8 v8 M86 108 h-8 v-8 M234 108 h8 v-8" className="ph-g-line" />
      <rect x="78" y="50" width="164" height="3" className="ph-g-fill ph-g-scan" />
      <text x="63" y="126" className="ph-g-label">Tesseract.js OCR</text>
      <g transform="translate(176 116)">
        <path d="M0 0 H130 V40 H22 L12 50 V40 H0 Z" className="ph-g-line ph-g-white" />
        <text x="8" y="17" className="ph-g-label ph-g-strong ph-g-typed">Hint: by parts,</text>
        <text x="8" y="31" className="ph-g-label ph-g-keepcase ph-g-typed" style={{ animationDelay: '1.1s' }}>twice, u = x²</text>
      </g>
    </svg>
  );
}

/* --------------------------------------------------- Drowning wearable */

export function WearableGraphic() {
  return (
    <figure className="ph-photo">
      {/* eslint-disable-next-line @next/next/no-img-element -- a single static photo; next/image adds nothing here */}
      <img src={asset('/projects/drowning-wearable.jpg')} alt="Two people wiring the breadboarded ESP32-S3 sensors and testing the pump on the yellow flotation bladder" width={960} height={1280} loading="lazy" />
      <figcaption>Bench test: sensors, pump and bladder</figcaption>
    </figure>
  );
}
