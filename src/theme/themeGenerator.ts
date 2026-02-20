import type { ColorPalette, ColorRamp } from './colorPalettes';
import { errorPalette } from './colorPalettes';

export type ThemeMode = 'light' | 'dark';

export interface SemanticColors {
  // Primary colors
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  
  // Secondary colors
  secondary: string;
  onSecondary: string;
  secondaryContainer: string;
  onSecondaryContainer: string;
  
  // Tertiary colors
  tertiary: string;
  onTertiary: string;
  tertiaryContainer: string;
  onTertiaryContainer: string;
  
  // Error colors
  error: string;
  onError: string;
  errorContainer: string;
  onErrorContainer: string;
  
  // Fixed colors
  primaryFixed: string;
  primaryFixedDim: string;
  onPrimaryFixed: string;
  onPrimaryFixedVariant: string;
  
  secondaryFixed: string;
  secondaryFixedDim: string;
  onSecondaryFixed: string;
  onSecondaryFixedVariant: string;
  
  tertiaryFixed: string;
  tertiaryFixedDim: string;
  onTertiaryFixed: string;
  onTertiaryFixedVariant: string;
  
  // Surface colors
  surfaceDim: string;
  surface: string;
  surfaceBright: string;
  surfaceContainerLowest: string;
  surfaceContainerLow: string;
  surfaceContainer: string;
  surfaceContainerHigh: string;
  surfaceContainerHighest: string;
  onSurface: string;
  onSurfaceVariant: string;
  
  // Inverse colors
  inverseSurface: string;
  inverseOnSurface: string;
  inversePrimary: string;
  
  // Outline colors
  outline: string;
  outlineVariant: string;
  
  // Shadow and scrim
  shadow: string;
  scrim: string;
}

/**
 * Генерує семантичні кольори на основі палітри та режиму теми
 */
export function generateTheme(
  palette: ColorPalette,
  mode: ThemeMode
): SemanticColors {
  const isLight = mode === 'light';
  
  // Функція для отримання кольору з градієнта з fallback на найближче значення
  const getColor = (ramp: ColorRamp, key: keyof ColorRamp): string => {
    if (ramp[key]) return ramp[key];
    // Fallback для відсутніх ключів
    const keys: (keyof ColorRamp)[] = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 95, 98, 99, 100];
    const numKey = typeof key === 'number' ? key : parseInt(key as string);
    // Знаходимо найближчий ключ
    let closest = keys[0];
    let minDiff = Math.abs(numKey - (typeof closest === 'number' ? closest : parseInt(closest as string)));
    for (const k of keys) {
      const kNum = typeof k === 'number' ? k : parseInt(k as string);
      const diff = Math.abs(numKey - kNum);
      if (diff < minDiff) {
        minDiff = diff;
        closest = k;
      }
    }
    return ramp[closest];
  };
  
  return {
    // Primary colors
    primary: isLight ? getColor(palette.primary, 40) : getColor(palette.primary, 80),
    onPrimary: isLight ? getColor(palette.primary, 100) : getColor(palette.primary, 20),
    primaryContainer: isLight ? getColor(palette.primary, 90) : getColor(palette.primary, 30),
    onPrimaryContainer: isLight ? getColor(palette.primary, 10) : getColor(palette.primary, 90),
    
    // Secondary colors
    secondary: isLight ? getColor(palette.secondary, 40) : getColor(palette.secondary, 80),
    onSecondary: isLight ? getColor(palette.secondary, 100) : getColor(palette.secondary, 20),
    secondaryContainer: isLight ? getColor(palette.secondary, 90) : getColor(palette.secondary, 30),
    onSecondaryContainer: isLight ? getColor(palette.secondary, 10) : getColor(palette.secondary, 90),
    
    // Tertiary colors
    tertiary: isLight ? getColor(palette.tertiary, 40) : getColor(palette.tertiary, 80),
    onTertiary: isLight ? getColor(palette.tertiary, 100) : getColor(palette.tertiary, 20),
    tertiaryContainer: isLight ? getColor(palette.tertiary, 90) : getColor(palette.tertiary, 30),
    onTertiaryContainer: isLight ? getColor(palette.tertiary, 10) : getColor(palette.tertiary, 90),
    
    // Error colors
    error: isLight ? getColor(errorPalette, 40) : getColor(errorPalette, 80),
    onError: isLight ? getColor(errorPalette, 100) : getColor(errorPalette, 20),
    errorContainer: isLight ? getColor(errorPalette, 90) : getColor(errorPalette, 30),
    onErrorContainer: isLight ? getColor(errorPalette, 10) : getColor(errorPalette, 90),
    
    // Fixed colors
    primaryFixed: isLight ? getColor(palette.primary, 90) : getColor(palette.primary, 90),
    primaryFixedDim: isLight ? getColor(palette.primary, 80) : getColor(palette.primary, 80),
    onPrimaryFixed: isLight ? getColor(palette.primary, 10) : getColor(palette.primary, 10),
    onPrimaryFixedVariant: isLight ? getColor(palette.primary, 30) : getColor(palette.primary, 30),
    
    secondaryFixed: isLight ? getColor(palette.secondary, 90) : getColor(palette.secondary, 90),
    secondaryFixedDim: isLight ? getColor(palette.secondary, 80) : getColor(palette.secondary, 80),
    onSecondaryFixed: isLight ? getColor(palette.secondary, 10) : getColor(palette.secondary, 10),
    onSecondaryFixedVariant: isLight ? getColor(palette.secondary, 30) : getColor(palette.secondary, 30),
    
    tertiaryFixed: isLight ? getColor(palette.tertiary, 90) : getColor(palette.tertiary, 90),
    tertiaryFixedDim: isLight ? getColor(palette.tertiary, 80) : getColor(palette.tertiary, 80),
    onTertiaryFixed: isLight ? getColor(palette.tertiary, 10) : getColor(palette.tertiary, 10),
    onTertiaryFixedVariant: isLight ? getColor(palette.tertiary, 30) : getColor(palette.tertiary, 30),
    
    // Surface colors
    // Використовуємо тільки існуючі ключі з палітри
    surfaceDim: isLight ? getColor(palette.neutral, 90) : getColor(palette.neutral, 10),
    surface: isLight ? getColor(palette.neutral, 98) : getColor(palette.neutral, 10),
    surfaceBright: isLight ? getColor(palette.neutral, 98) : getColor(palette.neutral, 20),
    surfaceContainerLowest: isLight ? getColor(palette.neutral, 100) : getColor(palette.neutral, 10),
    surfaceContainerLow: isLight ? getColor(palette.neutral, 95) : getColor(palette.neutral, 10),
    surfaceContainer: isLight ? getColor(palette.neutral, 95) : getColor(palette.neutral, 20),
    surfaceContainerHigh: isLight ? getColor(palette.neutral, 90) : getColor(palette.neutral, 20),
    surfaceContainerHighest: isLight ? getColor(palette.neutral, 90) : getColor(palette.neutral, 20),
    onSurface: isLight ? getColor(palette.neutral, 10) : getColor(palette.neutral, 90),
    onSurfaceVariant: isLight ? getColor(palette.neutralVariant, 30) : getColor(palette.neutralVariant, 80),
    
    // Inverse colors
    inverseSurface: isLight ? getColor(palette.neutral, 20) : getColor(palette.neutral, 90),
    inverseOnSurface: isLight ? getColor(palette.neutral, 95) : getColor(palette.neutral, 20),
    inversePrimary: isLight ? getColor(palette.primary, 80) : getColor(palette.primary, 40),
    
    // Outline colors
    outline: isLight ? getColor(palette.neutralVariant, 50) : getColor(palette.neutralVariant, 60),
    outlineVariant: isLight ? getColor(palette.neutralVariant, 80) : getColor(palette.neutralVariant, 30),
    
    // Shadow and scrim
    shadow: '#000000',
    scrim: '#000000',
  };
}
