// Small line icons for the world's HUD, drawn on a 24-unit grid in the site's
// square-cornered style. They inherit colour from the text around them.

import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Icon({ size = 20, children, ...rest }: IconProps & { children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true" {...rest}>
      {children}
    </svg>
  );
}

export const HexIcon = (p: IconProps) => <Icon {...p}><path d="M12 2.5 20.5 7.3v9.4L12 21.5l-8.5-4.8V7.3Z" /></Icon>;
export const HomeIcon = (p: IconProps) => <Icon {...p}><path d="M12 2.5 20.5 7.3v9.4L12 21.5l-8.5-4.8V7.3Z" /><path d="M9 16v-4.5l3-2 3 2V16" /></Icon>;
export const CloseIcon = (p: IconProps) => <Icon {...p}><path d="m6 6 12 12M18 6 6 18" /></Icon>;
export const PlayIcon = (p: IconProps) => <Icon {...p}><path d="M8 5v14l11-7Z" fill="currentColor" stroke="none" /></Icon>;
export const AgainIcon = (p: IconProps) => <Icon {...p}><path d="M19 12a7 7 0 1 1-2.05-4.95" /><path d="M19 4v4.5h-4.5" /></Icon>;
export const SendIcon = (p: IconProps) => <Icon {...p}><path d="M3 11.5 21 3l-6.5 18-3.2-7.3Z" /><path d="M11.3 13.7 21 3" /></Icon>;
export const CheckIcon = (p: IconProps) => <Icon {...p}><path d="m4.5 12.5 5 5 10-11" /></Icon>;
export const TrophyIcon = (p: IconProps) => <Icon {...p}><path d="M7 3.5h10v5a5 5 0 0 1-10 0Z" /><path d="M7 5.5H3.5v1.5A3.5 3.5 0 0 0 7 10.5M17 5.5h3.5v1.5a3.5 3.5 0 0 1-3.5 3.5M12 13.5V17M8 20.5h8M9.5 17h5v3.5h-5Z" /></Icon>;
export const ArrowIcon = ({ turn = 0, ...p }: IconProps & { turn?: number }) => <Icon {...p} style={{ transform: `rotate(${turn}deg)`, ...p.style }}><path d="M4 12h16M14 6l6 6-6 6" /></Icon>;
export const MailIcon = (p: IconProps) => <Icon {...p}><path d="M3 5.5h18v13H3Z" /><path d="m3 6 9 7 9-7" /></Icon>;
export const DoorIcon = (p: IconProps) => <Icon {...p}><path d="M5 21V3h11v18M3 21h18" /><path d="M16 4.5 20 6v15" /><path d="M12.5 12h.5" /></Icon>;
export const RunIcon = (p: IconProps) => <Icon {...p}><circle cx="14.5" cy="4.5" r="1.8" /><path d="m6 21 3.5-5.5 3 2.5 1-6-3.5-.5L7 14M13.5 12l2.5 3h4M10 11.5 12 8l4 1" /></Icon>;
export const FishIcon = (p: IconProps) => <Icon {...p}><path d="M2.5 12c3-4.5 9.5-6.5 14.5-1.5L21 7v10l-4-3.5C12 18.5 5.5 16.5 2.5 12Z" /><path d="M7 11.5h.5" /></Icon>;
export const RodIcon = (p: IconProps) => <Icon {...p}><path d="M3 21 19 3M19 3v11.5" /><path d="M17.5 17.5c0 1.4 1 2.5 2 2.5s1.5-.8 1.5-1.7" /><path d="M5.5 16h3v3" /></Icon>;
export const KnightIcon = (p: IconProps) => <Icon {...p}><path d="M6 21h12M7.5 21c0-4 1.5-5.5 3.5-7.5-2 .3-3.5.6-5-.5L9 5.5 10 3l1.5 2c4.5.5 7 4 7 9.5V21" /><path d="M11.5 8.5h.5" /></Icon>;
export const KingIcon = ({ filled, ...p }: IconProps & { filled?: boolean }) => (
  <Icon {...p}>
    <path d="M12 2.5v4M10 4.5h4" />
    <path d="M7 21h10l-1.2-4.5c2.5-1.8 3.7-4 3.2-6.2-.7-2.5-3.7-2.8-7-.6-3.3-2.2-6.3-1.9-7 .6-.5 2.2.7 4.4 3.2 6.2Z" fill={filled ? 'currentColor' : 'none'} />
  </Icon>
);
export const SpinnerIcon = (p: IconProps) => <Icon {...p} className={`w-spin ${p.className ?? ''}`}><path d="M12 3a9 9 0 1 1-9 9" /></Icon>;
export const DrawIcon = (p: IconProps) => <Icon {...p}><path d="M5 9h14M5 15h14" /></Icon>;
export const WarnIcon = (p: IconProps) => <Icon {...p}><path d="M12 3 22 20H2Z" /><path d="M12 10v4.5M12 17v.5" /></Icon>;
export const MouseIcon = (p: IconProps) => <Icon {...p}><rect x="6.5" y="3" width="11" height="18" rx="5.5" /><path d="M12 7v3.5" /></Icon>;
export const BobberIcon = (p: IconProps) => <Icon {...p}><path d="M12 2.5v5" /><circle cx="12" cy="13" r="5" /><path d="M7 13h10" /><path d="M3 20.5c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0" /></Icon>;
export const ReelIcon = (p: IconProps) => <Icon {...p}><circle cx="11" cy="12" r="6.5" /><circle cx="11" cy="12" r="1.5" /><path d="M11 5.5v3M11 15.5v3M4.5 12h3M14.5 12h3M17.5 12h3.5v4" /></Icon>;
export const SnapIcon = (p: IconProps) => <Icon {...p}><path d="M3 21 10 14M14 10l7-7" /><path d="M11 9.5 9 7.5M15 14.5l2 2M13.5 8l.5-2.5M10.5 16l-.5 2.5" /></Icon>;
