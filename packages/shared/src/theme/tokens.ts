import { z } from 'zod';

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'must be a #rrggbb hex color');

export const COLOR_TOKENS = [
  'bg',
  'surface',
  'surfaceAlt',
  'field',
  'text',
  'textMuted',
  'border',
  'accent',
  'accentInk',
  'accentAlt',
  'accentAltInk',
  'headerBg',
  'headerText',
  'danger',
  'owned',
  'wishlist',
  'notSearching',
] as const;
export type ColorToken = (typeof COLOR_TOKENS)[number];

export const COLOR_TOKEN_LABELS: Record<ColorToken, string> = {
  bg: 'Page background',
  surface: 'Cards',
  surfaceAlt: 'Raised cards',
  field: 'Inputs',
  text: 'Text',
  textMuted: 'Secondary text',
  border: 'Borders',
  accent: 'Accent',
  accentInk: 'Text on accent',
  accentAlt: 'Second accent',
  accentAltInk: 'Text on second accent',
  headerBg: 'Header background',
  headerText: 'Header text',
  danger: 'Danger',
  owned: 'Owned badge',
  wishlist: 'Wish list badge',
  notSearching: 'Not searching badge',
};

export const FONTS = [
  'system',
  'inter',
  'nunito',
  'quicksand',
  'creepster',
  'permanentMarker',
  'bebasNeue',
  'oswald',
  'graduate',
  'robotoCondensed',
  'robotoSlab',
  'playfair',
  'spaceMono',
] as const;
export const FontSchema = z.enum(FONTS);
export type FontId = z.infer<typeof FontSchema>;

export const PATTERNS = ['none', 'dots', 'grid', 'checker', 'pinstripes', 'stripes', 'tigerStripes', 'skyline', 'stitches', 'skulls', 'webs', 'bats'] as const;
export const PatternSchema = z.enum(PATTERNS);
export type PatternId = z.infer<typeof PatternSchema>;

export const SHADOWS = ['none', 'soft', 'hard', 'glow'] as const;
export const CARD_STYLES = ['flat', 'outlined', 'raised', 'stitched', 'ticket'] as const;

export const ThemeTokensSchema = z.object({
  colors: z.object(Object.fromEntries(COLOR_TOKENS.map((key) => [key, hex])) as Record<ColorToken, typeof hex>),
  displayFont: FontSchema,
  bodyFont: FontSchema,
  baseFontSize: z.number().min(12).max(22),
  headingCase: z.enum(['none', 'uppercase']),
  headingTracking: z.number().min(-0.05).max(0.3),
  radius: z.number().min(0).max(32),
  borderWidth: z.number().min(0).max(6),
  shadow: z.enum(SHADOWS),
  cardStyle: z.enum(CARD_STYLES),
  pagePattern: PatternSchema,
  pagePatternColor: hex,
  pagePatternOpacity: z.number().min(0).max(1),
  headerPattern: PatternSchema,
  headerPatternColor: hex,
  headerPatternOpacity: z.number().min(0).max(1),
  tagline: z.string().max(80),
});
export type ThemeTokens = z.infer<typeof ThemeTokensSchema>;

export const ThemeOverridesSchema = ThemeTokensSchema.omit({ colors: true })
  .partial()
  .extend({ colors: ThemeTokensSchema.shape.colors.partial().optional() });
export type ThemeOverrides = z.infer<typeof ThemeOverridesSchema>;
