'use client';

import {createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState} from 'react';
import {THEME_COLOR_DARK, THEME_COLOR_LIGHT, THEME_STORAGE_KEY} from './themeStorage';

export type Theme = 'light' | 'dark';

type ThemeContextValue = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function themeFromDom(): Theme {
  if (typeof document === 'undefined') {
    return 'light';
  }
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

function persistTheme(theme: Theme): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    /* ignore quota / private mode */
  }
}

export function applyThemeClass(theme: Theme): void {
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.style.colorScheme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute(
    'content',
    theme === 'dark' ? THEME_COLOR_DARK : THEME_COLOR_LIGHT,
  );
}

export function ThemeProvider({children}: {children: ReactNode}) {
  const [theme, setThemeState] = useState<Theme>('light');

  useEffect(() => {
    const next = themeFromDom();
    setThemeState(next);
    applyThemeClass(next);
  }, []);

  const setTheme = useCallback((next: Theme) => {
    persistTheme(next);
    applyThemeClass(next);
    setThemeState(next);
  }, []);

  const toggleTheme = useCallback(() => {
    const next: Theme = themeFromDom() === 'dark' ? 'light' : 'dark';
    persistTheme(next);
    applyThemeClass(next);
    setThemeState(next);
  }, []);

  const value = useMemo(() => ({theme, setTheme, toggleTheme}), [setTheme, theme, toggleTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return ctx;
}
