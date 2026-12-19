import type { PatternId } from '@cc/shared';

export const PATTERN_LABELS: Record<PatternId, string> = {
  none: 'None',
  dots: 'Polka dots',
  grid: 'Grid',
  checker: 'Checkerboard',
  pinstripes: 'Pinstripes',
  stripes: 'Diagonal stripes',
  tigerStripes: 'Tiger stripes',
  skyline: 'City skyline',
  stitches: 'Stitches',
  skulls: 'Skulls',
  webs: 'Spider webs',
  bats: 'Bats',
};

const TILES: Record<Exclude<PatternId, 'none'>, { width: number; height: number; body: (c: string) => string }> = {
  dots: { width: 24, height: 24, body: (c) => `<circle cx="6" cy="6" r="3" fill="${c}"/><circle cx="18" cy="18" r="3" fill="${c}"/>` },
  grid: { width: 32, height: 32, body: (c) => `<path d="M32 0H0V32" fill="none" stroke="${c}" stroke-width="1"/>` },
  checker: { width: 32, height: 32, body: (c) => `<rect width="16" height="16" fill="${c}"/><rect x="16" y="16" width="16" height="16" fill="${c}"/>` },
  pinstripes: { width: 18, height: 18, body: (c) => `<rect x="8" width="1.5" height="18" fill="${c}"/>` },
  stripes: { width: 20, height: 20, body: (c) => `<path d="M-5 5L5 -5M0 20L20 0M15 25L25 15" stroke="${c}" stroke-width="5"/>` },
  tigerStripes: {
    width: 80, height: 80,
    body: (c) =>
      `<g fill="${c}"><path d="M0 10C20 18 30 4 48 14C36 16 26 24 0 20Z"/><path d="M30 40C48 46 60 34 80 42C66 46 54 54 34 50Z"/><path d="M0 62C14 66 22 58 38 64C28 68 16 74 0 72Z"/><path d="M52 4C62 8 70 2 80 6C72 10 64 14 56 12Z"/></g>`,
  },
  skyline: {
    width: 480,
    height: 200,
    body: (c) =>
      `<path fill="${c}" d="M0 200V191H12V200ZM52 200V184H66V200ZM68 200V178H80V200ZM82 200V174H96V200ZM98 200V176H120V200ZM101 200V167H117V200ZM104 200V161H114V200ZM107 200V158H111V200ZM122 200V180H132V200ZM136 200V162H152V200ZM154 200V172H166V200ZM168 200V165H182V200ZM168 165L175 158L182 165ZM184 200V178H198V200ZM200 200V170H212V200ZM205 200V164H206.5V200ZM214 200V168H232V200ZM217 200V164H229V200ZM220 200V161H226V200ZM234 200V181H254V200ZM256 200V174H268V200ZM270 200V184H288V200ZM290 200V166L296 160H306V200ZM308 200V176H320V200ZM322 200V186H346V200ZM348 200V179H358V200ZM360 200V189H382V200ZM384 200V182H398V200ZM400 200V191H426V200ZM428 200V185H440V200ZM442 200V193H462V200ZM464 200V188H480V200Z"/><path fill="${c}" fill-rule="evenodd" d="M16 200V170L18 167H30L32 170V200ZM136 163Q144 148 152 163ZM20 200V192Q22 187 24 192V200ZM25 200V192Q27 187 29 192V200ZM139 159Q144 152 149 159Z"/><path fill="none" stroke="${c}" stroke-width="1.2" d="M0 182Q10 176 17 168M31 168Q40 182 50 188M0 193H52"/>`,
  },
  stitches: {
    width: 28, height: 28,
    body: (c) => `<path d="M2 14H26M8 9V19M20 9V19" stroke="${c}" stroke-width="2" stroke-linecap="round"/>`,
  },
  skulls: {
    width: 56, height: 56,
    body: (c) =>
      `<g fill="${c}"><path d="M28 12c-8 0-13 5-13 12 0 4 2 7 5 8v5h16v-5c3-1 5-4 5-8 0-7-5-12-13-12zm-5 11a3 3 0 1 1 0 6 3 3 0 0 1 0-6zm10 0a3 3 0 1 1 0 6 3 3 0 0 1 0-6z" fill-rule="evenodd"/><path d="M33 9l5-4v8zM43 9l-5-4v8z"/><circle cx="38" cy="9" r="1.6"/></g>`,
  },
  webs: {
    width: 72, height: 72,
    body: (c) =>
      `<g fill="none" stroke="${c}" stroke-width="1"><path d="M0 0L72 72M0 0L72 24M0 0L24 72M0 0L72 48M0 0L48 72"/><path d="M14 0Q12 12 0 14M30 0Q27 27 0 30M48 0Q43 43 0 48M68 0Q61 61 0 68"/></g>`,
  },
  bats: {
    width: 64, height: 64,
    body: (c) =>
      `<path fill="${c}" d="M32 26c1-3 2-4 2-4l1 3c2-1 5-1 8 1 1-3 4-5 8-5-2 2-2 5-1 7-3-1-6 0-7 2-2-2-5-2-7 0l-4 4-4-4c-2-2-5-2-7 0-1-2-4-3-7-2 1-2 1-5-1-7 4 0 7 2 8 5 3-2 6-2 8-1l1-3s1 1 2 4z"/>`,
  },
};

export function patternUrl(pattern: PatternId, color: string, opacity: number): string {
  if (pattern === 'none' || opacity <= 0) return 'none';
  const tile = TILES[pattern];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${tile.width}" height="${tile.height}" opacity="${opacity}">${tile.body(color)}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
