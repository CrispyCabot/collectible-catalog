import { z } from 'zod';
import { CurrencySchema } from './currency.js';
import { DEFAULT_THEME, ThemeSchema } from './theme/theme.js';

export const AccountSettingsSchema = z.object({
  currency: CurrencySchema,
  theme: ThemeSchema,
  displayName: z.string().trim().max(60),
});
export type AccountSettings = z.infer<typeof AccountSettingsSchema>;

export const DEFAULT_SETTINGS: AccountSettings = {
  currency: 'USD',
  theme: DEFAULT_THEME,
  displayName: '',
};
