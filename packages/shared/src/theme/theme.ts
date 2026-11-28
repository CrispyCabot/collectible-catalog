import { z } from 'zod';
import { PRESET_TOKENS, PresetSchema } from './presets.js';
import { ThemeOverridesSchema, type ThemeTokens } from './tokens.js';

export const ThemeSchema = z.object({
  preset: PresetSchema,
  overrides: ThemeOverridesSchema.default({}),
});
export type Theme = z.infer<typeof ThemeSchema>;

export const DEFAULT_THEME: Theme = { preset: 'monsterHigh', overrides: {} };

export function resolveTheme(theme: Theme | null | undefined): ThemeTokens {
  const chosen = theme ?? DEFAULT_THEME;
  const base = PRESET_TOKENS[chosen.preset];
  const { colors, ...rest } = chosen.overrides;
  const defined = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined));
  const definedColors = Object.fromEntries(Object.entries(colors ?? {}).filter(([, v]) => v !== undefined));
  return { ...base, ...defined, colors: { ...base.colors, ...definedColors } };
}
