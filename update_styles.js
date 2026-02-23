const fs = require('fs');

// 1) Update ThemeContext.tsx
let tsx = fs.readFileSync('src/theme/ThemeContext.tsx', 'utf-8');

tsx = tsx.replace(/export interface ThemeColors \{[\s\S]*?\}/, `export interface ThemeColors {
  background: string;
  surface: string;
  surfaceVariant: string;
  surfaceContainerLowest: string;
  surfaceContainerLow: string;
  surfaceContainer: string;
  surfaceContainerHigh: string;
  surfaceContainerHighest: string;
  primary: string;
  secondary: string;
  outline: string;
  icon: string;
  iconSecondary: string;
  accent: string;
  accentVariant: string;
  panelBg: string;
}`);

tsx = tsx.replace(/const LightTheme: ThemeColors = \{[\s\S]*?\};/, `const LightTheme: ThemeColors = {
  background: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceVariant: '#E9ECEF',
  surfaceContainerLowest: '#FFFFFF',
  surfaceContainerLow: '#F8F9FA',
  surfaceContainer: '#F0F4FA',
  surfaceContainerHigh: '#E9ECEF',
  surfaceContainerHighest: '#DEE2E6',
  primary: '#0957D0',
  secondary: '#5F6368',
  outline: 'transparent',
  icon: '#01639B',
  iconSecondary: '#5F6368',
  accent: '#0957D0',
  accentVariant: '#C2E7FF',
  panelBg: '#F0F4FA',
};`);

tsx = tsx.replace(/const DarkTheme: ThemeColors = \{[\s\S]*?\};/, `const DarkTheme: ThemeColors = {
  background: '#121212',
  surface: '#121212',
  surfaceVariant: '#2A2A2A',
  surfaceContainerLowest: '#000000',
  surfaceContainerLow: '#1A1C1E',
  surfaceContainer: '#1E1F20',
  surfaceContainerHigh: '#2A2B2D',
  surfaceContainerHighest: '#343538',
  primary: '#A8C7FA',
  secondary: '#9AA0A6',
  outline: 'transparent',
  icon: '#C2E7FF',
  iconSecondary: '#9AA0A6',
  accent: '#A8C7FA',
  accentVariant: '#004A77',
  panelBg: '#1E1F20',
};`);

tsx = tsx.replace(/root\.style\.setProperty\('--bg-color', c\.background\);[\s\S]*?root\.classList\.toggle\('theme-dark', mode === 'dark'\);/, `root.style.setProperty('--bg-color', c.background);
    root.style.setProperty('--surface-color', c.surface);
    root.style.setProperty('--surface-variant', c.surfaceVariant);
    root.style.setProperty('--surface-container-lowest', c.surfaceContainerLowest);
    root.style.setProperty('--surface-container-low', c.surfaceContainerLow);
    root.style.setProperty('--surface-container', c.surfaceContainer);
    root.style.setProperty('--surface-container-high', c.surfaceContainerHigh);
    root.style.setProperty('--surface-container-highest', c.surfaceContainerHighest);
    
    root.style.setProperty('--text-primary', c.primary);
    root.style.setProperty('--text-secondary', c.secondary);
    root.style.setProperty('--border', c.outline);
    root.style.setProperty('--icon-color', c.icon);
    root.style.setProperty('--icon-secondary', c.iconSecondary);
    root.style.setProperty('--accent', c.accent);
    root.style.setProperty('--primary', c.primary);
    root.style.setProperty('--accent-variant', c.accentVariant);
    root.style.setProperty('--panel-bg', c.panelBg);

    // Derived variables
    root.style.setProperty('--hover-color', c.surfaceContainerHighest);
    root.style.setProperty('--border-hover', c.secondary);
    root.style.setProperty('--text-muted', c.secondary);
    root.style.setProperty('--elevated-color', c.surfaceContainerHigh);

    document.body.style.backgroundColor = c.background;
    document.body.style.color = c.primary;

    root.classList.toggle('theme-dark', mode === 'dark');`);

fs.writeFileSync('src/theme/ThemeContext.tsx', tsx);
console.log('ThemeContext.tsx updated');


// 2) Update index.css
let css = fs.readFileSync('src/index.css', 'utf-8');

// Replace CSS variables section
css = css.replace(/:root \{[\s\S]*?--transition:[^\n]+\n\}/, `:root {
  /* Theme tokens (set dynamically by ThemeContext) */
  --bg-color: #121212;
  --surface-color: #121212;
  --surface-variant: #2A2A2A;
  --surface-container-lowest: #000000;
  --surface-container-low: #1A1C1E;
  --surface-container: #1E1F20;
  --surface-container-high: #2A2B2D;
  --surface-container-highest: #343538;
  --elevated-color: #2A2B2D;
  --hover-color: #343538;

  --text-primary: #EDEDED;
  --text-secondary: #9AA0A6;
  --text-muted: #9AA0A6;

  --icon-color: #EDEDED;
  --icon-secondary: #9AA0A6;

  --primary: #A8C7FA;
  --accent: #A8C7FA;
  --accent-variant: #004A77;

  --border: transparent;
  --border-hover: #9AA0A6;

  --radius-sm: 8px;
  --radius-md: 12px;
  --radius-lg: 16px;

  --transition: 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}`);

// Regex replaces for glows, gradients, and borders
css = css.replace(/box-shadow:[^;]+;/g, '');
css = css.replace(/background:\s*linear-gradient\([^;]+;/g, 'background: var(--primary);');
css = css.replace(/background: var\(--primary\);\n\s*-webkit-background-clip: text;/g, 'color: var(--primary);\n  /* -webkit-background-clip: text; */');
css = css.replace(/-webkit-text-fill-color: transparent;/g, '');
css = css.replace(/background-clip: text;/g, '/* background-clip: text; */');

// General borders to none
css = css.replace(/border(-[a-z]+)?:\s*1px solid var\(--border\);/g, 'border$1: none;');
css = css.replace(/border:\s*2px solid transparent;/g, 'border: none;');
css = css.replace(/border:\s*2px solid var\(--border-hover\);/g, 'border: none;');

// Logo
css = css.replace(/\.logo-icon \{[\s\S]*?\}/, `.logo-icon {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--primary);
  border-radius: var(--radius-sm);
  color: var(--surface-container-lowest);
  font-size: 14px;
}`);

css = css.replace(/\.search-bar \{[\s\S]*?\}/, `.search-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  background: var(--surface-container);
  border-radius: 28px;
  height: 56px;
  padding: 0 20px;
  flex: 1;
  max-width: 500px;
  transition: background var(--transition);
  border: none;
}`);

css = css.replace(/\.search-bar:focus-within \{[\s\S]*?\}/, `.search-bar:focus-within {
  background: var(--surface-container-high);
}`);

css = css.replace(/\.icon-card \{[\s\S]*?\}/, `.icon-card {
  background: transparent;
  border: none;
  border-radius: var(--radius-md);
  padding: 21px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  cursor: pointer;
  transition: all var(--transition);
}`);

css = css.replace(/\.icon-card:hover \{[\s\S]*?\}/, `.icon-card:hover {
  background: var(--surface-container-low);
  transform: translateY(-2px);
}`);

css = css.replace(/\.icon-card\.selected \{[\s\S]*?\}/, `.icon-card.selected {
  background: var(--accent-variant);
}`);

css = css.replace(/\.details-panel \{[\s\S]*?\}/, `.details-panel {
  width: 380px;
  background: var(--surface-container);
  border-left: none;
  padding: 24px;
  position: fixed;
  right: 0;
  top: 0;
  bottom: 0;
  transform: translateX(100%);
  transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  z-index: 100;
  display: flex;
  flex-direction: column;
  gap: 20px;
  overflow-y: auto;
}`);

css = css.replace(/\.close-btn \{[\s\S]*?\}/, `.close-btn {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: none;
  background: var(--surface-container-high);
  color: var(--text-secondary);
  font-size: 14px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all var(--transition);
}`);

css = css.replace(/\.close-btn:hover \{[\s\S]*?\}/, `.close-btn:hover {
  background: var(--surface-container-highest);
  color: var(--text-primary);
}`);

css = css.replace(/\.preview-box \{[\s\S]*?\}/, `.preview-box {
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--surface-container-lowest);
  border: none;
  border-radius: var(--radius-lg);
  padding: 16px;
}`);

css = css.replace(/\.playback-controls \{[\s\S]*?\}/, `.playback-controls {
  background: var(--surface-container-low);
  border: none;
  border-radius: var(--radius-md);
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}`);

css = css.replace(/\.control-btn \{[\s\S]*?\}/, `.control-btn {
  width: 36px;
  height: 36px;
  border-radius: var(--radius-sm);
  border: none;
  background: var(--surface-container-high);
  color: var(--text-primary);
  font-size: 14px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all var(--transition);
}`);

css = css.replace(/\.control-btn:hover:not\(:disabled\) \{[\s\S]*?\}/, `.control-btn:hover:not(:disabled) {
  background: var(--surface-container-highest);
}`);

css = css.replace(/\.play-btn \{[\s\S]*?\}/, `.play-btn {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: var(--primary);
  color: var(--surface-container-lowest);
  border: none;
  font-size: 16px;
}`);

css = css.replace(/\.speed-btn \{[\s\S]*?\}/, `.speed-btn {
  padding: 3px 8px;
  border-radius: 6px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  font-size: 11px;
  font-family: inherit;
  font-weight: 500;
  cursor: pointer;
  transition: all var(--transition);
}`);

css = css.replace(/\.speed-btn\.active \{[\s\S]*?\}/, `.speed-btn.active {
  background: var(--surface-container-highest);
  color: var(--text-primary);
}`);

css = css.replace(/\.info-card \{[\s\S]*?\}/, `.info-card {
  background: var(--surface-container-low);
  border: none;
  border-radius: var(--radius-sm);
  padding: 8px 10px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  text-align: center;
}`);

css = css.replace(/\.color-row \{[\s\S]*?\}/, `.color-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: var(--surface-container-low);
  border: none;
  border-radius: var(--radius-sm);
  padding: 8px 10px;
  transition: background var(--transition);
}`);

css = css.replace(/\.color-row:hover \{[\s\S]*?\}/, `.color-row:hover {
  background: var(--surface-container-high);
}`);

css = css.replace(/\.color-picker \{[\s\S]*?\}/, `.color-picker {
  width: 24px;
  height: 24px;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  background: var(--surface-container-highest);
  padding: 0;
  -webkit-appearance: none;
  appearance: none;
}`);

css = css.replace(/\.btn-export \{[\s\S]*?\}/, `.btn-export {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 12px 20px;
  border: none;
  border-radius: var(--radius-md);
  background: var(--primary);
  color: #ffffff;
  font-size: 13px;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  transition: all var(--transition);
  margin-top: auto;
  flex-shrink: 0;
}`);

css = css.replace(/\.btn-export:hover \{[\s\S]*?\}/, `.btn-export:hover {
  transform: translateY(-1px);
  filter: brightness(1.1);
}`);

// Sidebar colors
css = css.replace(/var\(--hover-color\)/g, 'var(--surface-container-high)');
css = css.replace(/var\(--accent-surface\)/g, 'var(--surface-container-highest)');
css = css.replace(/var\(--panel-bg\)/g, 'var(--surface-container)');

fs.writeFileSync('src/index.css', css);
console.log('index.css updated');
