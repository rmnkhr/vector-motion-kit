import { useTheme } from '../theme/ThemeContext';
import type { ThemeColorName } from '../theme/colorPalettes';
import { colorPalettes } from '../theme/colorPalettes';

export default function SettingsPage() {
  const { colorName, setColorName, mode } = useTheme();

  const colorOptions: Array<{ name: ThemeColorName; label: string; primaryColor: string }> = [
    {
      name: 'green',
      label: 'Зелена',
      primaryColor: colorPalettes.green.primary[50],
    },
    {
      name: 'purple',
      label: 'Фіолетова',
      primaryColor: colorPalettes.purple.primary[50],
    },
    {
      name: 'teal',
      label: 'Бірюзова',
      primaryColor: colorPalettes.teal.primary[50],
    },
  ];

  return (
    <div className="settings-page">
      <div className="settings-header">
        <h1>Налаштування</h1>
        <p className="settings-subtitle">Оберіть колірну тему для інтерфейсу</p>
      </div>

      <div className="settings-section">
        <h2 className="section-title">Колірна тема</h2>
        <div className="color-theme-grid">
          {colorOptions.map((option) => {
            const isSelected = colorName === option.name;
            return (
              <button
                key={option.name}
                className={`color-theme-card ${isSelected ? 'selected' : ''}`}
                onClick={() => setColorName(option.name)}
                aria-pressed={isSelected}
              >
                <div className="color-preview">
                  <div
                    className="color-preview-primary"
                    style={{ backgroundColor: option.primaryColor }}
                  />
                  <div className="color-preview-gradient">
                    <div
                      className="gradient-stop"
                      style={{ backgroundColor: colorPalettes[option.name].primary[30] }}
                    />
                    <div
                      className="gradient-stop"
                      style={{ backgroundColor: colorPalettes[option.name].primary[50] }}
                    />
                    <div
                      className="gradient-stop"
                      style={{ backgroundColor: colorPalettes[option.name].primary[70] }}
                    />
                    <div
                      className="gradient-stop"
                      style={{ backgroundColor: colorPalettes[option.name].primary[90] }}
                    />
                  </div>
                </div>
                <div className="color-theme-label">{option.label}</div>
                {isSelected && (
                  <div className="color-theme-check">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
                    </svg>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="settings-section">
        <h2 className="section-title">Режим відображення</h2>
        <div className="mode-info">
          <p>Поточний режим: <strong>{mode === 'light' ? 'Світлий' : 'Темний'}</strong></p>
          <p className="mode-hint">Використовуйте перемикач у верхній панелі для зміни режиму</p>
        </div>
      </div>
    </div>
  );
}
