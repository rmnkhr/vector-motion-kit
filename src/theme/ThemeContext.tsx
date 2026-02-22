import { createContext, useContext, useState, useEffect, ReactNode } from 'react';

export type ThemeMode = 'light' | 'dark';

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceVariant: string;
  primary: string;
  secondary: string;
  outline: string;
  icon: string;
  iconSecondary: string;
  accent: string;
  accentVariant: string;
  panelBg: string;
}

const LightTheme: ThemeColors = {
  background: '#FFFFFF',
  surface: '#F8F9FA',
  surfaceVariant: '#E9ECEF',
  primary: '#1F1F1F',
  secondary: '#5F6368',
  outline: '#DADCE0',
  icon: '#1F1F1F',
  iconSecondary: '#5F6368',
  accent: '#1A73E8',
  accentVariant: '#D2E3FC',
  panelBg: '#F0F4FA',
};

const DarkTheme: ThemeColors = {
  background: '#121212',
  surface: '#1E1E1E',
  surfaceVariant: '#2A2A2A',
  primary: '#EDEDED',
  secondary: '#9AA0A6',
  outline: '#3C4043',
  icon: '#C5C7C5',
  iconSecondary: '#9AA0A6',
  accent: '#8AB4F8',
  accentVariant: '#1F3A5F',
  panelBg: '#1E1F20',
};

function getThemeColors(mode: ThemeMode): ThemeColors {
  return mode === 'light' ? LightTheme : DarkTheme;
}

function hexToRgba(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

interface ThemeContextType {
  mode: ThemeMode;
  colors: ThemeColors;
  toggleMode: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const STORAGE_KEY = 'vmk-theme-mode';

function getDefaultMode(): ThemeMode {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === 'light' || saved === 'dark') return saved;
  // Use system preference as default
  if (window.matchMedia('(prefers-color-scheme: light)').matches) return 'light';
  return 'dark';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<ThemeMode>(getDefaultMode);
  const colors = getThemeColors(mode);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, mode);
  }, [mode]);

  useEffect(() => {
    const root = document.documentElement;
    const c = colors;

    root.style.setProperty('--bg-color', c.background);
    root.style.setProperty('--surface-color', c.surface);
    root.style.setProperty('--surface-variant', c.surfaceVariant);
    root.style.setProperty('--text-primary', c.primary);
    root.style.setProperty('--text-secondary', c.secondary);
    root.style.setProperty('--border', c.outline);
    root.style.setProperty('--icon-color', c.icon);
    root.style.setProperty('--icon-secondary', c.iconSecondary);
    root.style.setProperty('--accent', c.accent);
    root.style.setProperty('--accent-variant', c.accentVariant);
    root.style.setProperty('--panel-bg', c.panelBg);

    // Derived variables
    root.style.setProperty('--accent-glow', hexToRgba(c.accent, 0.25));
    root.style.setProperty('--accent-surface', hexToRgba(c.accent, 0.08));
    root.style.setProperty('--hover-color', c.surfaceVariant);
    root.style.setProperty('--border-hover', c.secondary);
    root.style.setProperty('--text-muted', c.secondary);
    root.style.setProperty('--elevated-color', c.surfaceVariant);

    document.body.style.backgroundColor = c.background;
    document.body.style.color = c.primary;

    root.classList.toggle('theme-dark', mode === 'dark');
    root.classList.toggle('theme-light', mode === 'light');
  }, [colors, mode]);

  const toggleMode = () => {
    setMode(prev => (prev === 'light' ? 'dark' : 'light'));
  };

  return (
    <ThemeContext.Provider value={{ mode, colors, toggleMode }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
