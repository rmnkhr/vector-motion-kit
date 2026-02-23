import { createContext, useContext, useState, useEffect, ReactNode } from 'react';

export type ThemeMode = 'light' | 'dark';

export interface ThemeColors {
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  surface: string;
  onSurface: string;
  surfaceVariant: string;
  onSurfaceVariant: string;
  outline: string;
  outlineVariant: string;
  background: string;
  onBackground: string;
}

const LightTheme: ThemeColors = {
  primary: '#0957D0',
  onPrimary: '#FFFFFF',
  primaryContainer: '#D3E3FD',
  onPrimaryContainer: '#041E49',
  surface: '#FEF7FF',
  onSurface: '#1F1F1F',
  surfaceVariant: '#E0E2EC',
  onSurfaceVariant: '#44474F',
  outline: '#74777F',
  outlineVariant: '#C4C6D0',
  background: '#FEF7FF',
  onBackground: '#1F1F1F',
};

const DarkTheme: ThemeColors = {
  primary: '#A8C7FA',
  onPrimary: '#002C6A',
  primaryContainer: '#0B429C',
  onPrimaryContainer: '#D3E3FD',
  surface: '#121212',
  onSurface: '#E3E2E6',
  surfaceVariant: '#44474F',
  onSurfaceVariant: '#C4C6D0',
  outline: '#8E9099',
  outlineVariant: '#44474F',
  background: '#121212',
  onBackground: '#E3E2E6',
};

function getThemeColors(mode: ThemeMode): ThemeColors {
  return mode === 'light' ? LightTheme : DarkTheme;
}

function hexToRgba(hex: string, alpha: number): string {
  if (hex.length === 4) {
    hex = '#' + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3];
  }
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

    root.style.setProperty('--md-sys-color-primary', c.primary);
    root.style.setProperty('--md-sys-color-on-primary', c.onPrimary);
    root.style.setProperty('--md-sys-color-primary-container', c.primaryContainer);
    root.style.setProperty('--md-sys-color-on-primary-container', c.onPrimaryContainer);
    root.style.setProperty('--md-sys-color-surface', c.surface);
    root.style.setProperty('--md-sys-color-on-surface', c.onSurface);
    root.style.setProperty('--md-sys-color-surface-variant', c.surfaceVariant);
    root.style.setProperty('--md-sys-color-on-surface-variant', c.onSurfaceVariant);
    root.style.setProperty('--md-sys-color-outline', c.outline);
    root.style.setProperty('--md-sys-color-outline-variant', c.outlineVariant);
    root.style.setProperty('--md-sys-color-background', c.background);
    root.style.setProperty('--md-sys-color-on-background', c.onBackground);

    // Elevation Tints (Alpha of Primary)
    root.style.setProperty('--md-sys-elevation-0', 'transparent');
    root.style.setProperty('--md-sys-elevation-1', hexToRgba(c.primary, 0.05));
    root.style.setProperty('--md-sys-elevation-2', hexToRgba(c.primary, 0.08));
    root.style.setProperty('--md-sys-elevation-3', hexToRgba(c.primary, 0.11));
    root.style.setProperty('--md-sys-elevation-4', hexToRgba(c.primary, 0.12));
    root.style.setProperty('--md-sys-elevation-5', hexToRgba(c.primary, 0.14));

    // Optional mapping to legacy variables so things don't break immediately
    root.style.setProperty('--bg-color', c.background);
    root.style.setProperty('--surface-color', c.surface);
    root.style.setProperty('--surface-variant', c.surfaceVariant);
    root.style.setProperty('--surface-container-low', c.surface === '#FEF7FF' || c.surface === '#FFFFFF' ? '#F8F9FA' : '#1A1C1E');
    root.style.setProperty('--surface-container-high', c.surface === '#FEF7FF' || c.surface === '#FFFFFF' ? '#E9ECEF' : '#2A2B2D');
    root.style.setProperty('--surface-container-highest', c.surface === '#FEF7FF' || c.surface === '#FFFFFF' ? '#DEE2E6' : '#343538');
    root.style.setProperty('--text-primary', c.onSurface);
    root.style.setProperty('--text-secondary', c.onSurfaceVariant);
    root.style.setProperty('--text-muted', c.onSurfaceVariant);
    root.style.setProperty('--icon-color', c.onSurface);
    root.style.setProperty('--border', c.outlineVariant);
    root.style.setProperty('--elevated-color', c.surface);
    root.style.setProperty('--hover-color', c.surfaceVariant);
    root.style.setProperty('--accent', c.primary);
    root.style.setProperty('--panel-bg', c.surface);

    document.body.style.backgroundColor = c.background;
    document.body.style.color = c.onSurface;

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
