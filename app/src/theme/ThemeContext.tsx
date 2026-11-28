import { resolveTheme, type Theme, type ThemeTokens } from '@cc/shared';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useSettings } from '../api/queries.js';
import type { ThemeState } from './ThemeState.js';
import { applyTheme } from './applyTheme.js';

const ThemeContext = createContext<ThemeState>({ tokens: resolveTheme(null), setOverride: () => undefined });

// The page theme is the account theme unless a page, such as a collection, supplies its own.
export function ThemeProvider({ children }: { children: ReactNode }) {
  const settings = useSettings();
  const [override, setOverride] = useState<Theme | null>(null);
  const tokens = useMemo(() => resolveTheme(override ?? settings.data?.theme ?? null), [override, settings.data?.theme]);

  useEffect(() => applyTheme(tokens), [tokens]);

  const value = useMemo(() => ({ tokens, setOverride }), [tokens]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useThemeTokens(): ThemeTokens {
  return useContext(ThemeContext).tokens;
}

export function usePageTheme(theme: Theme | null | undefined): void {
  const { setOverride } = useContext(ThemeContext);
  useEffect(() => {
    setOverride(theme ?? null);
    return () => setOverride(null);
  }, [setOverride, theme]);
}
