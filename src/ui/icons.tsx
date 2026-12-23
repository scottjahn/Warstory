import type { ReactNode } from 'react';
import { KEYWORDS, TERMS, type Term } from '../content/keywords';
import type { Keyword, UnitType } from '../engine';

const icon = (paths: ReactNode) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    {paths}
  </svg>
);
const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.4, strokeLinecap: 'round' as const };

export const TYPE_ICONS: Record<UnitType | 'operation', ReactNode> = {
  infantry: icon(<path d="M12 5c5 0 8.4 3.3 8.7 8.6l1.8.9v2.1H1.5v-2.1l1.8-.9C3.6 8.300 7 5 12 5zM7 18h2.200c.5 1.300 1.500 2 2.800 2s2.300-.7 2.800-2H17c-.6 2.500-2.500 4-5 4s-4.400-1.500-5-4z" />),
  tank: icon(
    <>
      <path d="M7 6h7l1.200 1.500H23v2h-7.500L15 12H6z" />
      <path fillRule="evenodd" d="M2.500 13h18l2 3-2.600 4H4.100l-2.600-4zM6 15.200a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3zm6 0a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3zm6 0a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3z" />
    </>,
  ),
  artillery: icon(
    <>
      <path d="M5.500 11.200 21.300 4l1 2.200-13.600 7.300z" />
      <path d="M9.500 14.500 2 20.500" {...line} />
      <path fillRule="evenodd" d="M11 11a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 3.200a1.800 1.800 0 1 0 0 3.600 1.800 1.800 0 0 0 0-3.600z" />
    </>,
  ),
  air: icon(<path d="M12 1.500c.9 0 1.500 1.300 1.500 3V9l9 4.500V16l-9-2.300v4.500l2.700 2v1.700L12 20.800l-4.200 1.100v-1.700l2.700-2v-4.500l-9 2.300v-2.500l9-4.500V4.500c0-1.700.6-3 1.500-3z" />),
  naval: icon(<path d="M11 3h1.600v4H16v3h3.500v4H23l-3.200 6H4.500L1 14h5v-3h3V7h2z" />),
  operation: icon(<path fillRule="evenodd" d="M4.500 2.500h11l4 4v15h-15zM8 9v1.800h8V9zm0 3.800v1.800h8v-1.800zm0 3.800v1.800h5v-1.800z" />),
};

export const KEYWORD_ICONS: Record<Keyword, ReactNode> = {
  guard: icon(<path d="M12 2l8.500 3v6.500c0 5-3.500 8.700-8.500 10.500-5-1.800-8.500-5.500-8.500-10.500V5z" />),
  blitz: icon(<path d="M14.500 1.500 4.500 13.500h6L8.500 22.500l11-13h-6.500z" />),
  // Crosshair, shell burst, double arrow, one and two plates, sandbags, a closed eye.
  ambush: icon(<path d="M12 1.500v6M12 16.500v6M1.500 12h6M16.500 12h6M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14z" {...line} />),
  bombard: icon(<path d="M12 1l2.300 6L20 4l-3 5.700 6 2.300-6 2.300 3 5.700-5.700-3L12 23l-2.300-6L4 20l3-5.700L1 12l6-2.300L4 4l5.700 3z" />),
  overrun: icon(<path d="M2 4h5l6.500 8L7 20H2l6.500-8zM11 4h5l6.500 8L16 20h-5l6.500-8z" />),
  armor1: icon(<path fillRule="evenodd" d="M6 2h12l4 4v12l-4 4H6l-4-4V6zM10.300 6.500v11h3.400v-11z" />),
  armor2: icon(<path fillRule="evenodd" d="M6 2h12l4 4v12l-4 4H6l-4-4V6zM7.300 6.500v11h3.200v-11zM13.500 6.500v11h3.200v-11z" />),
  dugIn: icon(<path d="M8 4h8a3 3 0 0 1 0 6H8a3 3 0 0 1 0-6zM4.500 12h5a3 3 0 0 1 0 6h-5a3 3 0 0 1 0-6zM14.500 12h5a3 3 0 0 1 0 6h-5a3 3 0 0 1 0-6zM2 20h20v2H2z" />),
  concealed: icon(<path d="M2 9c5.500 6.500 14.500 6.500 20 0M12 14v5M5.500 12 3 16.200M18.500 12l2.500 4.200" {...line} />),
};

export const ICONS = {
  destroyed: icon(<path fillRule="evenodd" d="M12 2c5.300 0 9 3.500 9 8.300 0 2.900-1.300 5-3.300 6.300V21h-3v-2h-1.500v2h-2.400v-2H9.300v2h-3v-4.400C4.300 15.300 3 13.200 3 10.300 3 5.500 6.700 2 12 2zM8.500 9a2.200 2.200 0 1 0 0 4.400 2.200 2.200 0 0 0 0-4.400zm7 0a2.200 2.200 0 1 0 0 4.400 2.200 2.200 0 0 0 0-4.400z" />),
  suppressed: icon(<path d="M12 2v12M6.500 9l5.500 6 5.500-6M3 20.500h18" {...line} />),
  special: icon(<path d="M12 1.500l3.100 6.900 7.400.8-5.500 5 1.500 7.400L12 17.900l-6.500 3.700L7 14.200l-5.500-5 7.400-.8z" />),
  hand: icon(<path d="M3 6.500 10 4l5 13.500-7 2.500zM12 4h8.500v14H17z" />),
  deck: icon(<path d="M5 2h13v2H7v14H5zM8.500 5.500H21V22H8.500z" />),
  supply: icon(<path fillRule="evenodd" d="M2.500 6.500 12 2l9.500 4.500v11L12 22l-9.500-4.500zM12 4.500 6.300 7.200 12 9.900l5.700-2.700zM5 9.300v6.700l5.800 2.700V12z" />),
  life: icon(<path d="M12 21.500C5 16.500 2 12.700 2 8.700 2 5.500 4.400 3 7.300 3c1.900 0 3.700 1 4.700 2.600C13 4 14.800 3 16.700 3 19.600 3 22 5.500 22 8.700c0 4-3 7.800-10 12.800z" />),
  menu: icon(<path d="M3 5h18v2.500H3zM3 10.700h18v2.500H3zM3 16.500h18V19H3z" />),
};

/** The sign for a word that is being explained, if it has one. */
export function termIcon(term: Term): ReactNode {
  if (term === TERMS.suppressed) return ICONS.suppressed;
  const keyword = (Object.keys(KEYWORDS) as Keyword[]).find((k) => KEYWORDS[k] === term);
  return keyword ? KEYWORD_ICONS[keyword] : null;
}

const STAR = 'M12 2.200l2.900 6.300 6.900.8-5.100 4.700 1.400 6.800-6.100-3.400-6.100 3.400 1.400-6.800-5.100-4.700 6.900-.8z';

/**
 * The marks the nations painted on their vehicles. Finland has the cross of its flag, because its forces marked theirs with
 * a swastika until 1945.
 */
export const NATION_MARKS: Record<string, ReactNode> = {
  churchill: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill="#1f3d6b" />
      <circle cx="12" cy="12" r="7.300" fill="#f3ead2" />
      <circle cx="12" cy="12" r="3.700" fill="#b8352a" />
    </svg>
  ),
  rommel: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#f3ead2" d="M7.500 1h9v6.500H23v9h-6.500V23h-9v-6.500H1v-9h6.500z" />
      <path fill="#1b1b1b" d="M9.700 1h4.600v8.700H23v4.600h-8.700V23H9.700v-8.700H1V9.700h8.700z" />
    </svg>
  ),
  roosevelt: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill="#1f3d6b" />
      <path fill="#f3ead2" d={STAR} />
    </svg>
  ),
  zhukov: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#c8372a" stroke="#f3ead2" strokeWidth="1.600" strokeLinejoin="round" d={STAR} />
    </svg>
  ),
  yamamoto: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill="#f3ead2" />
      <circle cx="12" cy="12" r="8.800" fill="#b8352a" />
    </svg>
  ),
  mannerheim: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#f3ead2" d="M1 4.500h22v15H1z" />
      <path fill="#1f4f93" d="M7 4.500h4v5.500h12v4H11v5.500H7V14H1v-4h6z" />
    </svg>
  ),
};
