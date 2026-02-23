const fs = require('fs');

// 1) Update ThemeContext.tsx
try {
    let tsx = fs.readFileSync('src/theme/ThemeContext.tsx', 'utf-8');

    tsx = tsx.replace(/export interface ThemeColors \{[\s\S]*?\}/, `export interface ThemeColors {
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
}`);

    tsx = tsx.replace(/const LightTheme: ThemeColors = \{[\s\S]*?\};/, `const LightTheme: ThemeColors = {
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
};`);

    tsx = tsx.replace(/const DarkTheme: ThemeColors = \{[\s\S]*?\};/, `const DarkTheme: ThemeColors = {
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
};`);

    if (!tsx.includes('function hexToRgba')) {
        tsx = tsx.replace(/function getDefaultMode/, `function hexToRgba(hex: string, alpha: number): string {
  if (hex.length === 4) {
    hex = '#' + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3];
  }
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return \`rgba(\${r}, \${g}, \${b}, \${alpha})\`;
}

function getDefaultMode`);
    } else {
        tsx = tsx.replace(/function hexToRgba\(hex: string, alpha: number\): string \{[\s\S]*?\}/, `function hexToRgba(hex: string, alpha: number): string {
  if (hex.length === 4) {
    hex = '#' + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3];
  }
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return \`rgba(\${r}, \${g}, \${b}, \${alpha})\`;
}`);
    }

    tsx = tsx.replace(/root\.style\.setProperty\('--bg-color', c\.background\);[\s\S]*?root\.classList\.toggle\('theme-dark', mode === 'dark'\);/, `root.style.setProperty('--md-sys-color-primary', c.primary);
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
    root.classList.toggle('theme-light', mode === 'light');`);

    fs.writeFileSync('src/theme/ThemeContext.tsx', tsx);
    console.log("Updated ThemeContext");

    // 2) Update index.css
    let css = fs.readFileSync('src/index.css', 'utf-8');

    // Roboto rule
    css = css.replace(/body \{\n\s*font-family:[^;]+;/, `body {\n  font-family: 'Roboto', sans-serif;`);

    // Add material symbols class
    if (!css.includes('.material-symbols-rounded')) {
        css += `\n/* ICON CLASS */\n.material-symbols-rounded {\n  font-family: 'Material Symbols Rounded';\n  font-weight: normal;\n  font-style: normal;\n  display: inline-block;\n  line-height: 1;\n  text-transform: none;\n  letter-spacing: normal;\n  word-wrap: normal;\n  white-space: nowrap;\n  direction: ltr;\n  font-variation-settings: 'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24;\n}\n`;
    }

    if (!css.includes('.m3-display')) {
        css += `
/* M3 Typography */
.m3-display { font-size: 57px; line-height: 64px; font-weight: 400; }
.m3-headline { font-size: 32px; line-height: 40px; font-weight: 400; }
.m3-title { font-size: 22px; line-height: 28px; font-weight: 500; }
.m3-body { font-size: 16px; line-height: 24px; font-weight: 400; }
.m3-label-large { font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: 0.1px; }
`;
    }

    function replaceCSS(selector, newRules) {
        const rx = new RegExp(selector.replace(/\./g, '\\.') + '\\s*\\{[\\s\\S]*?\\}', 'g');
        if (css.match(rx)) {
            css = css.replace(rx, newRules);
        }
    }

    replaceCSS('.play-btn', `.play-btn {
  width: 56px;
  height: 56px;
  border-radius: 16px;
  background-color: var(--md-sys-color-primary-container);
  color: var(--md-sys-color-on-primary-container);
  border: none;
  font-size: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  background-image: linear-gradient(var(--md-sys-elevation-3), var(--md-sys-elevation-3));
  box-shadow: 0px 4px 8px 3px rgba(0, 0, 0, 0.15);
  transition: all 0.2s cubic-bezier(0.2, 0, 0, 1);
}`);

    replaceCSS('.btn-export', `.btn-export {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 10px 24px;
  border: none;
  border-radius: 9999px;
  background-color: var(--md-sys-color-primary);
  color: var(--md-sys-color-on-primary);
  font-family: 'Roboto', sans-serif;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  margin-top: auto;
  transition: all 0.2s cubic-bezier(0.2, 0, 0, 1);
  background-image: linear-gradient(var(--md-sys-elevation-1), var(--md-sys-elevation-1));
  box-shadow: 0px 1px 3px 1px rgba(0, 0, 0, 0.15);
}`);

    replaceCSS('.icon-card', `.icon-card {
  background-color: var(--md-sys-color-surface);
  border: none;
  border-radius: 16px;
  padding: 21px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  cursor: pointer;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  background-image: linear-gradient(var(--md-sys-elevation-1), var(--md-sys-elevation-1));
}`);

    replaceCSS('.icon-card:hover', `.icon-card:hover {
  background-image: linear-gradient(var(--md-sys-elevation-2), var(--md-sys-elevation-2));
  transform: translateY(-2px);
  box-shadow: 0px 2px 6px 2px rgba(0, 0, 0, 0.15);
}`);

    replaceCSS('.icon-card.selected', `.icon-card.selected {
  background-color: var(--md-sys-color-primary-container);
  color: var(--md-sys-color-on-primary-container);
  background-image: linear-gradient(var(--md-sys-elevation-2), var(--md-sys-elevation-2));
}`);

    replaceCSS('.details-panel', `.details-panel {
  width: 380px;
  background-color: var(--md-sys-color-surface);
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
  background-image: linear-gradient(var(--md-sys-elevation-1), var(--md-sys-elevation-1));
  box-shadow: -4px 0 16px rgba(0, 0, 0, 0.1);
}`);

    replaceCSS('.playback-controls', `.playback-controls {
  background-color: var(--md-sys-color-surface);
  border: none;
  border-radius: 16px;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  background-image: linear-gradient(var(--md-sys-elevation-1), var(--md-sys-elevation-1));
}`);

    replaceCSS('.info-card', `.info-card {
  background-color: var(--md-sys-color-surface);
  border: none;
  border-radius: 12px;
  padding: 8px 10px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  text-align: center;
  background-image: linear-gradient(var(--md-sys-elevation-1), var(--md-sys-elevation-1));
}`);

    replaceCSS('.search-bar', `.search-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  background-color: var(--md-sys-color-surface);
  border-radius: 9999px;
  height: 56px;
  padding: 0 20px;
  flex: 1;
  max-width: 500px;
  transition: all 0.2s cubic-bezier(0.2, 0, 0, 1);
  border: none;
  background-image: linear-gradient(var(--md-sys-elevation-3), var(--md-sys-elevation-3));
}`);

    replaceCSS('.search-bar:focus-within', `.search-bar:focus-within {
  background-image: linear-gradient(var(--md-sys-elevation-4), var(--md-sys-elevation-4));
}`);

    replaceCSS('.sidebar', `.sidebar {
  width: 80px;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 20px;
  background-color: var(--md-sys-color-surface);
  flex-shrink: 0;
  gap: 12px;
  background-image: linear-gradient(var(--md-sys-elevation-2), var(--md-sys-elevation-2));
}`);

    replaceCSS('.nav-item', `.nav-item {
  width: 56px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
  cursor: pointer;
  color: var(--md-sys-color-on-surface-variant);
  transition: all 0.2s cubic-bezier(0.2, 0, 0, 1);
}`);

    replaceCSS('.nav-item:hover', `.nav-item:hover {
  background-color: var(--md-sys-color-surface-variant);
}`);

    replaceCSS('.nav-item.active', `.nav-item.active {
  color: var(--md-sys-color-on-primary-container);
  background-color: var(--md-sys-color-primary-container);
}`);

    replaceCSS('.logo h1', `.logo h1 {
  font-size: 22px;
  line-height: 28px;
  font-weight: 500;
  color: var(--md-sys-color-on-surface);
  white-space: nowrap;
}`);

    replaceCSS('.logo-icon', `.logo-icon {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--md-sys-color-primary);
  border-radius: 12px;
  color: var(--md-sys-color-on-primary);
  font-size: 24px;
}`);

    replaceCSS('.preview-box', `.preview-box {
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--md-sys-color-surface-variant);
  border: none;
  border-radius: 16px;
  padding: 16px;
}`);

    replaceCSS('.search-bar input', `.search-bar input {
  background: transparent;
  border: none;
  color: var(--md-sys-color-on-surface);
  font-size: 16px;
  line-height: 24px;
  font-family: inherit;
  outline: none;
  width: 100%;
}`);

    replaceCSS('.panel-header h2', `.panel-header h2 {
  font-size: 22px;
  line-height: 28px;
  font-weight: 500;
  color: var(--md-sys-color-on-surface);
  margin: 0;
}`);

    fs.writeFileSync('src/index.css', css);
    console.log("Updated index.css");

} catch (e) {
    console.error(e);
}
