import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import type { ThemeColorName, ColorPalette } from './colorPalettes';
import { colorPalettes } from './colorPalettes';
import type { ThemeMode, SemanticColors } from './themeGenerator';
import { generateTheme } from './themeGenerator';

// Функція для конвертації hex в rgba
function hexToRgba(hex: string, alpha: number): string {
  // Перевіряємо, чи це hex колір
  if (!hex || !hex.startsWith('#')) {
    return `rgba(0, 0, 0, ${alpha})`;
  }
  
  // Обробляємо різні формати hex
  let r: number, g: number, b: number;
  
  if (hex.length === 7) {
    // #RRGGBB
    r = parseInt(hex.slice(1, 3), 16);
    g = parseInt(hex.slice(3, 5), 16);
    b = parseInt(hex.slice(5, 7), 16);
  } else if (hex.length === 4) {
    // #RGB
    r = parseInt(hex[1] + hex[1], 16);
    g = parseInt(hex[2] + hex[2], 16);
    b = parseInt(hex[3] + hex[3], 16);
  } else {
    // Fallback
    return `rgba(0, 0, 0, ${alpha})`;
  }
  
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

interface ThemeContextType {
  mode: ThemeMode;
  colorName: ThemeColorName;
  colors: SemanticColors;
  setMode: (mode: ThemeMode) => void;
  setColorName: (colorName: ThemeColorName) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const STORAGE_KEY_MODE = 'vmk-theme-mode';
const STORAGE_KEY_COLOR = 'vmk-theme-color';

export function ThemeProvider({ children }: { children: ReactNode }) {
  // Завантажуємо збережені налаштування або використовуємо значення за замовчуванням
  const [mode, setModeState] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_MODE);
    return (saved === 'light' || saved === 'dark') ? saved : 'dark';
  });
  
  const [colorName, setColorNameState] = useState<ThemeColorName>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_COLOR);
    return (saved === 'green' || saved === 'purple' || saved === 'teal') ? saved : 'green';
  });

  const palette: ColorPalette = colorPalettes[colorName];
  const colors = generateTheme(palette, mode);

  // Зберігаємо зміни в localStorage
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_MODE, mode);
  }, [mode]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_COLOR, colorName);
  }, [colorName]);

  // Застосовуємо CSS змінні до документа
  useEffect(() => {
    const root = document.documentElement;
    
    // Primary
    root.style.setProperty('--md-primary', colors.primary);
    root.style.setProperty('--md-on-primary', colors.onPrimary);
    root.style.setProperty('--md-primary-container', colors.primaryContainer);
    root.style.setProperty('--md-on-primary-container', colors.onPrimaryContainer);
    
    // Secondary
    root.style.setProperty('--md-secondary', colors.secondary);
    root.style.setProperty('--md-on-secondary', colors.onSecondary);
    root.style.setProperty('--md-secondary-container', colors.secondaryContainer);
    root.style.setProperty('--md-on-secondary-container', colors.onSecondaryContainer);
    
    // Tertiary
    root.style.setProperty('--md-tertiary', colors.tertiary);
    root.style.setProperty('--md-on-tertiary', colors.onTertiary);
    root.style.setProperty('--md-tertiary-container', colors.tertiaryContainer);
    root.style.setProperty('--md-on-tertiary-container', colors.onTertiaryContainer);
    
    // Error
    root.style.setProperty('--md-error', colors.error);
    root.style.setProperty('--md-on-error', colors.onError);
    root.style.setProperty('--md-error-container', colors.errorContainer);
    root.style.setProperty('--md-on-error-container', colors.onErrorContainer);
    
    // Surface
    root.style.setProperty('--md-surface-dim', colors.surfaceDim);
    root.style.setProperty('--md-surface', colors.surface);
    root.style.setProperty('--md-surface-bright', colors.surfaceBright);
    root.style.setProperty('--md-surface-container-lowest', colors.surfaceContainerLowest);
    root.style.setProperty('--md-surface-container-low', colors.surfaceContainerLow);
    root.style.setProperty('--md-surface-container', colors.surfaceContainer);
    root.style.setProperty('--md-surface-container-high', colors.surfaceContainerHigh);
    root.style.setProperty('--md-surface-container-highest', colors.surfaceContainerHighest);
    root.style.setProperty('--md-on-surface', colors.onSurface);
    root.style.setProperty('--md-on-surface-variant', colors.onSurfaceVariant);
    
    // Outline
    root.style.setProperty('--md-outline', colors.outline);
    root.style.setProperty('--md-outline-variant', colors.outlineVariant);
    
    // Shadow
    root.style.setProperty('--md-shadow', colors.shadow);
    root.style.setProperty('--md-scrim', colors.scrim);
    
    // Inverse
    root.style.setProperty('--md-inverse-surface', colors.inverseSurface);
    root.style.setProperty('--md-inverse-on-surface', colors.inverseOnSurface);
    root.style.setProperty('--md-inverse-primary', colors.inversePrimary);
    
    // Додаткові змінні для accent-glow та accent-surface
    root.style.setProperty('--accent-glow', hexToRgba(colors.primary, 0.25));
    root.style.setProperty('--accent-surface', hexToRgba(colors.primary, 0.08));
    
    // Оновлюємо застарілі змінні для сумісності
    root.style.setProperty('--bg-color', colors.surface);
    root.style.setProperty('--surface-color', colors.surfaceContainer);
    root.style.setProperty('--elevated-color', colors.surfaceContainerHigh);
    root.style.setProperty('--hover-color', colors.surfaceContainerHigh);
    root.style.setProperty('--accent', colors.primary);
    root.style.setProperty('--accent-hover', colors.primary);
    root.style.setProperty('--text-primary', colors.onSurface);
    root.style.setProperty('--text-secondary', colors.onSurfaceVariant);
    root.style.setProperty('--text-muted', colors.outlineVariant);
    root.style.setProperty('--border', colors.outlineVariant);
    root.style.setProperty('--border-hover', colors.outline);
    
    // Встановлюємо background напряму на body для гарантії
    document.body.style.backgroundColor = colors.surface;
    document.body.style.color = colors.onSurface;
    
    // Додаємо клас для темного/світлого режиму
    root.classList.toggle('theme-dark', mode === 'dark');
    root.classList.toggle('theme-light', mode === 'light');
  }, [colors, mode]);

  const setMode = (newMode: ThemeMode) => {
    setModeState(newMode);
  };

  const setColorName = (newColorName: ThemeColorName) => {
    setColorNameState(newColorName);
  };

  return (
    <ThemeContext.Provider value={{ mode, colorName, colors, setMode, setColorName }}>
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
