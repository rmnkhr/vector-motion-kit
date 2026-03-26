import { createContext, useContext, useState, useEffect, ReactNode } from 'react';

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

const LightTheme: ThemeColors = {
  primary: '#0064efff',
  surfaceTint: '#3D5F90',
  onPrimary: '#FFFFFF',
  primaryContainer: '#D5E3FF',
  onPrimaryContainer: '#234776',
  secondary: '#2F628C',
  onSecondary: '#FFFFFF',
  secondaryContainer: '#CEE5FF',
  onSecondaryContainer: '#0F4A73',
  tertiary: '#296A48',
  onTertiary: '#FFFFFF',
  tertiaryContainer: '#AEF2C6',
  onTertiaryContainer: '#085231',
  error: '#BA1A1A',
  onError: '#FFFFFF',
  errorContainer: '#FFDAD6',
  onErrorContainer: '#93000A',
  background: '#F9F9FF',
  onBackground: '#191C20',
  surface: '#F5FAFB',
  onSurface: '#171D1E',
  surfaceVariant: '#DDE3EA',
  onSurfaceVariant: '#41484D',
  surfaceDim: '#D5DBDC',
  surfaceBright: '#F5FAFB',
  surfaceContainerLowest: '#FFFFFF',
  surfaceContainerLow: '#EFF5F6',
  surfaceContainer: '#E9EFF0',
  surfaceContainerHigh: '#E3E9EA',
  surfaceContainerHighest: '#DEE3E5',
  outline: '#71787E',
  outlineVariant: '#C0C7CD',
  shadow: '#000000',
  scrim: '#000000',
  inverseSurface: '#2B3133',
  inverseOnSurface: '#ECF2F3',
  inversePrimary: '#A6C8FF',
  primaryFixed: '#D5E3FF',
  onPrimaryFixed: '#001C3B',
  primaryFixedDim: '#A6C8FF',
  onPrimaryFixedVariant: '#234776',
  secondaryFixed: '#CEE5FF',
  onSecondaryFixed: '#001D33',
  secondaryFixedDim: '#9BCBFB',
  onSecondaryFixedVariant: '#0F4A73',
  tertiaryFixed: '#AEF2C6',
  onTertiaryFixed: '#002111',
  tertiaryFixedDim: '#92D5AB',
  onTertiaryFixedVariant: '#085231',
};

const DarkTheme: ThemeColors = {
  primary: '#A6C8FF',
  surfaceTint: '#A6C8FF',
  onPrimary: '#02315F',
  primaryContainer: '#234776',
  onPrimaryContainer: '#D5E3FF',
  secondary: '#9BCBFB',
  onSecondary: '#003353',
  secondaryContainer: '#0F4A73',
  onSecondaryContainer: '#CEE5FF',
  tertiary: '#92D5AB',
  onTertiary: '#003920',
  tertiaryContainer: '#085231',
  onTertiaryContainer: '#AEF2C6',
  error: '#FFB4AB',
  onError: '#690005',
  errorContainer: '#93000A',
  onErrorContainer: '#FFDAD6',
  background: '#111318',
  onBackground: '#E1E2E9',
  surface: '#0E1415',
  onSurface: '#DEE3E5',
  surfaceVariant: '#41484D',
  onSurfaceVariant: '#C0C7CD',
  surfaceDim: '#0E1415',
  surfaceBright: '#343A3B',
  surfaceContainerLowest: '#090F10',
  surfaceContainerLow: '#171D1E',
  surfaceContainer: '#1B2122',
  surfaceContainerHigh: '#252B2C',
  surfaceContainerHighest: '#303637',
  outline: '#8B9297',
  outlineVariant: '#41484D',
  shadow: '#000000',
  scrim: '#000000',
  inverseSurface: '#DEE3E5',
  inverseOnSurface: '#2B3133',
  inversePrimary: '#3D5F90',
  primaryFixed: '#D5E3FF',
  onPrimaryFixed: '#001C3B',
  primaryFixedDim: '#A6C8FF',
  onPrimaryFixedVariant: '#234776',
  secondaryFixed: '#CEE5FF',
  onSecondaryFixed: '#001D33',
  secondaryFixedDim: '#9BCBFB',
  onSecondaryFixedVariant: '#0F4A73',
  tertiaryFixed: '#AEF2C6',
  onTertiaryFixed: '#002111',
  tertiaryFixedDim: '#92D5AB',
  onTertiaryFixedVariant: '#085231',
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

    // Primary
    root.style.setProperty('--md-sys-color-primary', c.primary);
    root.style.setProperty('--md-sys-color-surface-tint', c.surfaceTint);
    root.style.setProperty('--md-sys-color-on-primary', c.onPrimary);
    root.style.setProperty('--md-sys-color-primary-container', c.primaryContainer);
    root.style.setProperty('--md-sys-color-on-primary-container', c.onPrimaryContainer);
    // Secondary
    root.style.setProperty('--md-sys-color-secondary', c.secondary);
    root.style.setProperty('--md-sys-color-on-secondary', c.onSecondary);
    root.style.setProperty('--md-sys-color-secondary-container', c.secondaryContainer);
    root.style.setProperty('--md-sys-color-on-secondary-container', c.onSecondaryContainer);
    // Tertiary
    root.style.setProperty('--md-sys-color-tertiary', c.tertiary);
    root.style.setProperty('--md-sys-color-on-tertiary', c.onTertiary);
    root.style.setProperty('--md-sys-color-tertiary-container', c.tertiaryContainer);
    root.style.setProperty('--md-sys-color-on-tertiary-container', c.onTertiaryContainer);
    // Error
    root.style.setProperty('--md-sys-color-error', c.error);
    root.style.setProperty('--md-sys-color-on-error', c.onError);
    root.style.setProperty('--md-sys-color-error-container', c.errorContainer);
    root.style.setProperty('--md-sys-color-on-error-container', c.onErrorContainer);
    // Background
    root.style.setProperty('--md-sys-color-background', c.background);
    root.style.setProperty('--md-sys-color-on-background', c.onBackground);
    // Surface
    root.style.setProperty('--md-sys-color-surface', c.surface);
    root.style.setProperty('--md-sys-color-on-surface', c.onSurface);
    root.style.setProperty('--md-sys-color-surface-variant', c.surfaceVariant);
    root.style.setProperty('--md-sys-color-on-surface-variant', c.onSurfaceVariant);
    root.style.setProperty('--md-sys-color-surface-dim', c.surfaceDim);
    root.style.setProperty('--md-sys-color-surface-bright', c.surfaceBright);
    root.style.setProperty('--md-sys-color-surface-container-lowest', c.surfaceContainerLowest);
    root.style.setProperty('--md-sys-color-surface-container-low', c.surfaceContainerLow);
    root.style.setProperty('--md-sys-color-surface-container', c.surfaceContainer);
    root.style.setProperty('--md-sys-color-surface-container-high', c.surfaceContainerHigh);
    root.style.setProperty('--md-sys-color-surface-container-highest', c.surfaceContainerHighest);
    // Outline
    root.style.setProperty('--md-sys-color-outline', c.outline);
    root.style.setProperty('--md-sys-color-outline-variant', c.outlineVariant);
    // Utility
    root.style.setProperty('--md-sys-color-shadow', c.shadow);
    root.style.setProperty('--md-sys-color-scrim', c.scrim);
    // Inverse
    root.style.setProperty('--md-sys-color-inverse-surface', c.inverseSurface);
    root.style.setProperty('--md-sys-color-inverse-on-surface', c.inverseOnSurface);
    root.style.setProperty('--md-sys-color-inverse-primary', c.inversePrimary);
    // Fixed
    root.style.setProperty('--md-sys-color-primary-fixed', c.primaryFixed);
    root.style.setProperty('--md-sys-color-on-primary-fixed', c.onPrimaryFixed);
    root.style.setProperty('--md-sys-color-primary-fixed-dim', c.primaryFixedDim);
    root.style.setProperty('--md-sys-color-on-primary-fixed-variant', c.onPrimaryFixedVariant);
    root.style.setProperty('--md-sys-color-secondary-fixed', c.secondaryFixed);
    root.style.setProperty('--md-sys-color-on-secondary-fixed', c.onSecondaryFixed);
    root.style.setProperty('--md-sys-color-secondary-fixed-dim', c.secondaryFixedDim);
    root.style.setProperty('--md-sys-color-on-secondary-fixed-variant', c.onSecondaryFixedVariant);
    root.style.setProperty('--md-sys-color-tertiary-fixed', c.tertiaryFixed);
    root.style.setProperty('--md-sys-color-on-tertiary-fixed', c.onTertiaryFixed);
    root.style.setProperty('--md-sys-color-tertiary-fixed-dim', c.tertiaryFixedDim);
    root.style.setProperty('--md-sys-color-on-tertiary-fixed-variant', c.onTertiaryFixedVariant);

    // Elevation Tints (Alpha of Primary)
    root.style.setProperty('--md-sys-elevation-0', 'transparent');
    root.style.setProperty('--md-sys-elevation-1', hexToRgba(c.primary, 0.05));
    root.style.setProperty('--md-sys-elevation-2', hexToRgba(c.primary, 0.08));
    root.style.setProperty('--md-sys-elevation-3', hexToRgba(c.primary, 0.11));
    root.style.setProperty('--md-sys-elevation-4', hexToRgba(c.primary, 0.12));
    root.style.setProperty('--md-sys-elevation-5', hexToRgba(c.primary, 0.14));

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
