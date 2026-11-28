import type { Theme, ThemeTokens } from '@cc/shared';

export interface ThemeState {
  tokens: ThemeTokens;
  setOverride: (theme: Theme | null) => void;
}
