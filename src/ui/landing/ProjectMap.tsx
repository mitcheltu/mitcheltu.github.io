/** Original miniature diagrams, inspired by map clarity and toy-like architecture. */
export function ProjectMap({ index }: { index: number }) {
  const palette = ['#dc917e', '#9cbfc9', '#d5bd80', '#a5c4b5', '#bcacd0', '#dcb09a'];
  const color = palette[index % palette.length];
  const routes = [
    'M-20 170 H90 Q125 170 125 135 V85 Q125 55 160 55 H240 Q275 55 275 85 V170 Q275 195 310 195 H440',
    'M-20 120 H85 Q115 120 140 85 T195 55 H255 Q295 55 295 95 V155 Q295 195 335 195 H440',
    'M-20 190 H65 Q105 190 105 150 V85 Q105 45 150 45 H280 Q325 45 325 90 V170 Q325 195 440 195',
  ];
  return <svg className="project-map" viewBox="0 0 420 240" fill="none" aria-hidden="true">
    <path d="M310 -20 C210 70 400 120 250 270" stroke="#182c33" strokeWidth="50" />
    <path d={routes[index % 3]} stroke="#516768" strokeWidth="17" strokeLinecap="round" />
    <path d={routes[index % 3]} stroke="#a7b9b0" strokeWidth="3" strokeLinecap="round" strokeDasharray="2 14" />
    {[[78,88],[192,130],[315,85]].map(([x,y],i) => <g key={i} transform={`translate(${x} ${y})`}>
      <ellipse cx="16" cy="35" rx="31" ry="11" fill="#112126" opacity=".4" />
      <path d="M-17 -9 L10 -22 L39 -8 L12 7 Z" fill={i === 1 ? '#e6dcc0' : color} />
      <path d="M-17 -9 L12 7 V37 L-17 21 Z" fill={color} />
      <path d="M12 7 L39 -8 V22 L12 37 Z" fill={color} style={{ filter:'brightness(.72)' }} />
      <path d="M-8 3 L1 8 V18 L-8 13 Z M20 11 L28 7 V17 L20 21 Z" fill="#273d41" />
    </g>)}
    <rect x={150 + index * 9} y="47" width="16" height="8" rx="3" fill={color} />
    <circle cx="65" cy="188" r="17" fill="#263b3d" stroke={color} strokeWidth="4" />
    <text x="65" y="192" textAnchor="middle" fill="#e7e9dc" fontFamily="Arial, sans-serif" fontSize="11" fontWeight="600">{index + 1}</text>
    <circle cx="350" cy="157" r="7" fill="#668b7c" /><circle cx="368" cy="168" r="5" fill="#8aa690" />
  </svg>;
}
