import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import '../../material-theme/light.css';
import '../../material-theme/dark.css';

export type ThemeMode = 'light' | 'dark';

export interface ThemeColors {
  // Primary
  primary: string;
  surfaceTint: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  // Secondary
  secondary: string;
  onSecondary: string;
  secondaryContainer: string;
  onSecondaryContainer: string;
  // Tertiary
  tertiary: string;
  onTertiary: string;
  tertiaryContainer: string;
  onTertiaryContainer: string;
  // Error
  error: string;
  onError: string;
  errorContainer: string;
  onErrorContainer: string;
  // Background
  background: string;
  onBackground: string;
  // Surface
  surface: string;
  onSurface: string;
  surfaceVariant: string;
  onSurfaceVariant: string;
  surfaceDim: string;
  surfaceBright: string;
  surfaceContainerLowest: string;
  surfaceContainerLow: string;
  surfaceContainer: string;
  surfaceContainerHigh: string;
  surfaceContainerHighest: string;
  // Outline
  outline: string;
  outlineVariant: string;
  // Utility
  shadow: string;
  scrim: string;
  // Inverse
  inverseSurface: string;
  inverseOnSurface: string;
  inversePrimary: string;
  // Fixed
  primaryFixed: string;
  onPrimaryFixed: string;
  primaryFixedDim: string;
  onPrimaryFixedVariant: string;
  secondaryFixed: string;
  onSecondaryFixed: string;
  secondaryFixedDim: string;
  onSecondaryFixedVariant: string;
  tertiaryFixed: string;
  onTertiaryFixed: string;
  tertiaryFixedDim: string;
  onTertiaryFixedVariant: string;
}

function colorWithAlpha(color: string, alpha: number): string {
  if (!color) return `rgba(0, 0, 0, ${alpha})`;

  if (color.startsWith('#')) {
    let hex = color;
    if (hex.length === 4) {
      hex = '#' + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3];
    }
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  const rgbMatch = color.match(/rgb\(\s*([0-9]+)[,\s]+([0-9]+)[,\s]+([0-9]+)\s*\)/i);
  if (rgbMatch) {
    return `rgba(${rgbMatch[1]}, ${rgbMatch[2]}, ${rgbMatch[3]}, ${alpha})`;
  }

  return color;
}

function cssVar(style: CSSStyleDeclaration, name: string): string {
  return style.getPropertyValue(name).trim();
}

function getThemeColors(): ThemeColors {
  const style = getComputedStyle(document.documentElement);

  return {
    primary: cssVar(style, '--md-sys-color-primary'),
    surfaceTint: cssVar(style, '--md-sys-color-surface-tint'),
    onPrimary: cssVar(style, '--md-sys-color-on-primary'),
    primaryContainer: cssVar(style, '--md-sys-color-primary-container'),
    onPrimaryContainer: cssVar(style, '--md-sys-color-on-primary-container'),
    secondary: cssVar(style, '--md-sys-color-secondary'),
    onSecondary: cssVar(style, '--md-sys-color-on-secondary'),
    secondaryContainer: cssVar(style, '--md-sys-color-secondary-container'),
    onSecondaryContainer: cssVar(style, '--md-sys-color-on-secondary-container'),
    tertiary: cssVar(style, '--md-sys-color-tertiary'),
    onTertiary: cssVar(style, '--md-sys-color-on-tertiary'),
    tertiaryContainer: cssVar(style, '--md-sys-color-tertiary-container'),
    onTertiaryContainer: cssVar(style, '--md-sys-color-on-tertiary-container'),
    error: cssVar(style, '--md-sys-color-error'),
    onError: cssVar(style, '--md-sys-color-on-error'),
    errorContainer: cssVar(style, '--md-sys-color-error-container'),
    onErrorContainer: cssVar(style, '--md-sys-color-on-error-container'),
    background: cssVar(style, '--md-sys-color-background'),
    onBackground: cssVar(style, '--md-sys-color-on-background'),
    surface: cssVar(style, '--md-sys-color-surface'),
    onSurface: cssVar(style, '--md-sys-color-on-surface'),
    surfaceVariant: cssVar(style, '--md-sys-color-surface-variant'),
    onSurfaceVariant: cssVar(style, '--md-sys-color-on-surface-variant'),
    surfaceDim: cssVar(style, '--md-sys-color-surface-dim'),
    surfaceBright: cssVar(style, '--md-sys-color-surface-bright'),
    surfaceContainerLowest: cssVar(style, '--md-sys-color-surface-container-lowest'),
    surfaceContainerLow: cssVar(style, '--md-sys-color-surface-container-low'),
    surfaceContainer: cssVar(style, '--md-sys-color-surface-container'),
    surfaceContainerHigh: cssVar(style, '--md-sys-color-surface-container-high'),
    surfaceContainerHighest: cssVar(style, '--md-sys-color-surface-container-highest'),
    outline: cssVar(style, '--md-sys-color-outline'),
    outlineVariant: cssVar(style, '--md-sys-color-outline-variant'),
    shadow: cssVar(style, '--md-sys-color-shadow'),
    scrim: cssVar(style, '--md-sys-color-scrim'),
    inverseSurface: cssVar(style, '--md-sys-color-inverse-surface'),
    inverseOnSurface: cssVar(style, '--md-sys-color-inverse-on-surface'),
    inversePrimary: cssVar(style, '--md-sys-color-inverse-primary'),
    primaryFixed: cssVar(style, '--md-sys-color-primary-fixed'),
    onPrimaryFixed: cssVar(style, '--md-sys-color-on-primary-fixed'),
    primaryFixedDim: cssVar(style, '--md-sys-color-primary-fixed-dim'),
    onPrimaryFixedVariant: cssVar(style, '--md-sys-color-on-primary-fixed-variant'),
    secondaryFixed: cssVar(style, '--md-sys-color-secondary-fixed'),
    onSecondaryFixed: cssVar(style, '--md-sys-color-on-secondary-fixed'),
    secondaryFixedDim: cssVar(style, '--md-sys-color-secondary-fixed-dim'),
    onSecondaryFixedVariant: cssVar(style, '--md-sys-color-on-secondary-fixed-variant'),
    tertiaryFixed: cssVar(style, '--md-sys-color-tertiary-fixed'),
    onTertiaryFixed: cssVar(style, '--md-sys-color-on-tertiary-fixed'),
    tertiaryFixedDim: cssVar(style, '--md-sys-color-tertiary-fixed-dim'),
    onTertiaryFixedVariant: cssVar(style, '--md-sys-color-on-tertiary-fixed-variant'),
  };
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
  if (window.matchMedia('(prefers-color-scheme: light)').matches) return 'light';
  return 'dark';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<ThemeMode>(getDefaultMode);
  const [colors, setColors] = useState<ThemeColors>(() => ({
    primary: '',
    surfaceTint: '',
    onPrimary: '',
    primaryContainer: '',
    onPrimaryContainer: '',
    secondary: '',
    onSecondary: '',
    secondaryContainer: '',
    onSecondaryContainer: '',
    tertiary: '',
    onTertiary: '',
    tertiaryContainer: '',
    onTertiaryContainer: '',
    error: '',
    onError: '',
    errorContainer: '',
    onErrorContainer: '',
    background: '',
    onBackground: '',
    surface: '',
    onSurface: '',
    surfaceVariant: '',
    onSurfaceVariant: '',
    surfaceDim: '',
    surfaceBright: '',
    surfaceContainerLowest: '',
    surfaceContainerLow: '',
    surfaceContainer: '',
    surfaceContainerHigh: '',
    surfaceContainerHighest: '',
    outline: '',
    outlineVariant: '',
    shadow: '',
    scrim: '',
    inverseSurface: '',
    inverseOnSurface: '',
    inversePrimary: '',
    primaryFixed: '',
    onPrimaryFixed: '',
    primaryFixedDim: '',
    onPrimaryFixedVariant: '',
    secondaryFixed: '',
    onSecondaryFixed: '',
    secondaryFixedDim: '',
    onSecondaryFixedVariant: '',
    tertiaryFixed: '',
    onTertiaryFixed: '',
    tertiaryFixedDim: '',
    onTertiaryFixedVariant: '',
  }));

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, mode);
  }, [mode]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('light', 'dark', 'theme-dark', 'theme-light');
    root.classList.add(mode);

    const c = getThemeColors();
    setColors(c);

    // Elevation Tints (Alpha of Primary)
    root.style.setProperty('--md-sys-elevation-0', 'transparent');
    root.style.setProperty('--md-sys-elevation-1', colorWithAlpha(c.primary, 0.05));
    root.style.setProperty('--md-sys-elevation-2', colorWithAlpha(c.primary, 0.08));
    root.style.setProperty('--md-sys-elevation-3', colorWithAlpha(c.primary, 0.11));
    root.style.setProperty('--md-sys-elevation-4', colorWithAlpha(c.primary, 0.12));
    root.style.setProperty('--md-sys-elevation-5', colorWithAlpha(c.primary, 0.14));

    // Legacy variable aliases
    root.style.setProperty('--bg-color', c.background);
    root.style.setProperty('--surface-color', c.surface);
    root.style.setProperty('--surface-variant', c.surfaceVariant);
    root.style.setProperty('--surface-container-lowest', c.surfaceContainerLowest);
    root.style.setProperty('--surface-container-low', c.surfaceContainerLow);
    root.style.setProperty('--surface-container-high', c.surfaceContainerHigh);
    root.style.setProperty('--surface-container-highest', c.surfaceContainerHighest);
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
  }, [mode]);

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
