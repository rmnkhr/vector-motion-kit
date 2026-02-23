import { useTheme } from '../theme/ThemeContext';

export default function ThemeToggle() {
  const { mode, toggleMode } = useTheme();

  return (
    <button
      className="theme-toggle"
      onClick={toggleMode}
      title={mode === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
      aria-label={mode === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
    >
      {mode === 'light' ? (
        <span className="material-symbols-rounded">dark_mode</span>
      ) : (
        <span className="material-symbols-rounded">light_mode</span>
      )}
    </button>
  );
}
