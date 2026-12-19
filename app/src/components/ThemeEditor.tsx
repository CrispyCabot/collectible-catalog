import {
  CARD_STYLES,
  COLOR_TOKENS,
  COLOR_TOKEN_LABELS,
  FONTS,
  PATTERNS,
  PRESETS,
  PRESET_LABELS,
  SHADOWS,
  resolveTheme,
  type FontId,
  type PatternId,
  type Theme,
  type ThemeOverrides,
} from '@cc/shared';
import { useState } from 'react';
import { FeedbackForm } from '../feedback/FeedbackForm.js';
import { FONT_OPTIONS, loadFont } from '../theme/fonts.js';
import { PATTERN_LABELS } from '../theme/patterns.js';
import { Dialog } from './Dialog.js';

const CARD_LABELS: Record<(typeof CARD_STYLES)[number], string> = {
  flat: 'Flat',
  outlined: 'Outlined',
  raised: 'Raised',
  stitched: 'Stitched',
  ticket: 'Ticket stub',
};

const SHADOW_LABELS: Record<(typeof SHADOWS)[number], string> = { none: 'None', soft: 'Soft', hard: 'Hard offset', glow: 'Glow' };

export function ThemeEditor({ theme, onChange }: { theme: Theme; onChange: (theme: Theme) => void }) {
  const tokens = resolveTheme(theme);
  const set = (overrides: ThemeOverrides) => onChange({ ...theme, overrides: { ...theme.overrides, ...overrides } });
  const customized = Object.keys(theme.overrides).length > 0;
  const [suggesting, setSuggesting] = useState(false);

  function fontSelect(label: string, value: FontId, key: 'displayFont' | 'bodyFont') {
    return (
      <label className="field">
        <span>{label}</span>
        <select
          value={value}
          style={{ fontFamily: FONT_OPTIONS[value].family }}
          onChange={(e) => {
            const id = e.target.value as FontId;
            loadFont(id);
            set({ [key]: id });
          }}
        >
          {FONTS.map((f) => (
            <option key={f} value={f}>
              {FONT_OPTIONS[f].label}
            </option>
          ))}
        </select>
      </label>
    );
  }

  function patternRow(prefix: 'page' | 'header', label: string) {
    const pattern = tokens[`${prefix}Pattern`];
    return (
      <div className="theme-editor__pattern">
        <label className="field">
          <span>{label}</span>
          <select value={pattern} onChange={(e) => set({ [`${prefix}Pattern`]: e.target.value as PatternId })}>
            {PATTERNS.map((p) => (
              <option key={p} value={p}>
                {PATTERN_LABELS[p]}
              </option>
            ))}
          </select>
        </label>
        <label className="field field--color">
          <span>Color</span>
          <input type="color" value={tokens[`${prefix}PatternColor`]} onChange={(e) => set({ [`${prefix}PatternColor`]: e.target.value })} />
        </label>
        <label className="field">
          <span>Strength</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={tokens[`${prefix}PatternOpacity`]}
            onChange={(e) => set({ [`${prefix}PatternOpacity`]: Number(e.target.value) })}
          />
        </label>
      </div>
    );
  }

  return (
    <div className="theme-editor">
      <div className="theme-editor__presets">
        {PRESETS.map((p) => {
          const preview = resolveTheme({ preset: p, overrides: {} });
          return (
            <button
              key={p}
              type="button"
              className={`preset${theme.preset === p ? ' preset--active' : ''}`}
              style={{ background: preview.colors.bg, color: preview.colors.text, borderColor: preview.colors.accent }}
              onClick={() => onChange({ preset: p, overrides: theme.preset === p ? theme.overrides : {} })}
            >
              <span className="preset__swatches">
                {[preview.colors.accent, preview.colors.accentAlt, preview.colors.headerBg, preview.colors.surface].map((c, i) => (
                  <i key={i} style={{ background: c }} />
                ))}
              </span>
              {PRESET_LABELS[p]}
            </button>
          );
        })}
      </div>
      <div className="actions">
        {customized && (
          <button type="button" className="btn btn--small btn--ghost" onClick={() => onChange({ ...theme, overrides: {} })}>
            Reset to {PRESET_LABELS[theme.preset]}
          </button>
        )}
        <button type="button" className="btn btn--small btn--ghost" onClick={() => setSuggesting(true)}>
          Suggest a theme
        </button>
      </div>
      {suggesting && (
        <Dialog title="Suggest a theme" onClose={() => setSuggesting(false)}>
          <FeedbackForm kind="themeSuggestion" />
        </Dialog>
      )}

      <h3>Colors</h3>
      <div className="theme-editor__colors">
        {COLOR_TOKENS.map((token) => (
          <label key={token} className="field field--color">
            <input
              type="color"
              value={tokens.colors[token]}
              onChange={(e) => set({ colors: { ...theme.overrides.colors, [token]: e.target.value } })}
            />
            <span>{COLOR_TOKEN_LABELS[token]}</span>
          </label>
        ))}
      </div>

      <h3>Type</h3>
      <div className="grid-2">
        {fontSelect('Headings', tokens.displayFont, 'displayFont')}
        {fontSelect('Body', tokens.bodyFont, 'bodyFont')}
        <label className="field">
          <span>Text size: {tokens.baseFontSize}px</span>
          <input type="range" min={12} max={22} value={tokens.baseFontSize} onChange={(e) => set({ baseFontSize: Number(e.target.value) })} />
        </label>
        <label className="field">
          <span>Heading letter spacing</span>
          <input
            type="range"
            min={-0.05}
            max={0.3}
            step={0.01}
            value={tokens.headingTracking}
            onChange={(e) => set({ headingTracking: Number(e.target.value) })}
          />
        </label>
        <label className="field field--inline">
          <input
            type="checkbox"
            checked={tokens.headingCase === 'uppercase'}
            onChange={(e) => set({ headingCase: e.target.checked ? 'uppercase' : 'none' })}
          />
          <span>Uppercase headings</span>
        </label>
        <label className="field">
          <span>Tagline</span>
          <input value={tokens.tagline} maxLength={80} onChange={(e) => set({ tagline: e.target.value })} />
        </label>
      </div>

      <h3>Shape</h3>
      <div className="grid-2">
        <label className="field">
          <span>Corner rounding: {tokens.radius}px</span>
          <input type="range" min={0} max={32} value={tokens.radius} onChange={(e) => set({ radius: Number(e.target.value) })} />
        </label>
        <label className="field">
          <span>Border width: {tokens.borderWidth}px</span>
          <input type="range" min={0} max={6} value={tokens.borderWidth} onChange={(e) => set({ borderWidth: Number(e.target.value) })} />
        </label>
        <label className="field">
          <span>Cards</span>
          <select value={tokens.cardStyle} onChange={(e) => set({ cardStyle: e.target.value as (typeof CARD_STYLES)[number] })}>
            {CARD_STYLES.map((s) => (
              <option key={s} value={s}>
                {CARD_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Shadow</span>
          <select value={tokens.shadow} onChange={(e) => set({ shadow: e.target.value as (typeof SHADOWS)[number] })}>
            {SHADOWS.map((s) => (
              <option key={s} value={s}>
                {SHADOW_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <h3>Patterns</h3>
      {patternRow('page', 'Page background')}
      {patternRow('header', 'Header')}
    </div>
  );
}
