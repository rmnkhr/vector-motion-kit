import { useTheme } from '../theme/ThemeContext';

export default function ThemeToggle() {
  const { mode, setMode } = useTheme();

  return (
    <button
      className="theme-toggle"
      onClick={() => setMode(mode === 'light' ? 'dark' : 'light')}
      title={mode === 'light' ? 'Перемкнути на темну тему' : 'Перемкнути на світлу тему'}
      aria-label={mode === 'light' ? 'Перемкнути на темну тему' : 'Перемкнути на світлу тему'}
    >
      {mode === 'light' ? (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 3c.132 0 .263 0 .393 0a7.5 7.5 0 0 0 7.92 12.446a9 9 0 1 1 -8.313-12.454z" />
        </svg>
      ) : (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
          <circle cx="12" cy="12" r="5" />
          <path d="M12 1v2m0 18v2M4.22 4.22l1.42 1.42m12.72 12.72l1.42 1.42M1 12h2m18 0h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      )}
    </button>
  );
}
