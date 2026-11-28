import { COLOR_TOKENS, type ThemeTokens } from '@cc/shared';
import { FONT_OPTIONS, loadFont } from './fonts.js';
import { patternUrl } from './patterns.js';

const SHADOWS: Record<ThemeTokens['shadow'], string> = {
  none: 'none',
  soft: '0 6px 18px rgb(0 0 0 / 0.18)',
  hard: '4px 4px 0 var(--c-border)',
  glow: '0 0 18px color-mix(in srgb, var(--c-accent) 45%, transparent)',
};

function kebab(token: string): string {
  return token.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
}

export function themeVariables(t: ThemeTokens): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const token of COLOR_TOKENS) vars[`--c-${kebab(token)}`] = t.colors[token];
  Object.assign(vars, {
    '--font-display': FONT_OPTIONS[t.displayFont].family,
    '--font-body': FONT_OPTIONS[t.bodyFont].family,
    '--fs-base': `${t.baseFontSize}px`,
    '--heading-case': t.headingCase,
    '--heading-tracking': `${t.headingTracking}em`,
    '--radius': `${t.radius}px`,
    '--border-w': `${t.borderWidth}px`,
    '--shadow': SHADOWS[t.shadow],
    '--page-pattern': patternUrl(t.pagePattern, t.pagePatternColor, t.pagePatternOpacity),
    '--header-pattern': patternUrl(t.headerPattern, t.headerPatternColor, t.headerPatternOpacity),
    '--cba-accent': t.colors.accent,
    '--cba-accent-ink': t.colors.accentInk,
    '--cba-bg': t.colors.bg,
    '--cba-surface': t.colors.surface,
    '--cba-field': t.colors.field,
    '--cba-text': t.colors.text,
    '--cba-muted': t.colors.textMuted,
    '--cba-border': t.colors.border,
    '--cba-danger': t.colors.danger,
    '--cba-radius': `${t.radius}px`,
    '--cba-font': FONT_OPTIONS[t.bodyFont].family,
  });
  return vars;
}

export function applyTheme(t: ThemeTokens, el: HTMLElement = document.documentElement): void {
  loadFont(t.displayFont);
  loadFont(t.bodyFont);
  for (const [name, value] of Object.entries(themeVariables(t))) el.style.setProperty(name, value);
  el.dataset.cardStyle = t.cardStyle;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.colors.headerBg);
}
