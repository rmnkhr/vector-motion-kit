const fs = require('fs');

// 1) Update ThemeContext.tsx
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

// We'll calculate the RGB for primary to use in elevation tints.
// For Light Theme, Primary is #0957D0
// For Dark Theme, Primary is #A8C7FA
tsx = tsx.replace(/const LightTheme: ThemeColors = \{[\s\S]*?\};/, `const LightTheme: ThemeColors = {
  primary: '#0957D0',
  onPrimary: '#FFFFFF',
  primaryContainer: '#D3E3FD',
  onPrimaryContainer: '#041E49',
  surface: '#FEF7FF', // or #FFFFFF/F8F9FA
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

tsx = tsx.replace(/function hexToRgba\(hex: string, alpha: number\): string \{[\s\S]*?\}/, `function hexToRgba(hex: string, alpha: number): string {
  if (hex.length === 4) {
    hex = '#' + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3];
  }
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return \`rgba(\${r}, \${g}, \${b}, \${alpha})\`;
}`);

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
    root.style.setProperty('--text-primary', c.onSurface);
    root.style.setProperty('--icon-color', c.onSurface);
    root.style.setProperty('--border', 'transparent');

    document.body.style.backgroundColor = c.background;
    document.body.style.color = c.onSurface;

    root.classList.toggle('theme-dark', mode === 'dark');
    root.classList.toggle('theme-light', mode === 'light');`);

fs.writeFileSync('src/theme/ThemeContext.tsx', tsx);


// 2) Update index.css
let css = fs.readFileSync('src/index.css', 'utf-8');

// Roboto rule
css = css.replace(/body \{\n\s*font-family: [^;]+;/, `body {\n  font-family: 'Roboto', sans-serif;`);

// Add material symbols class
if (!css.includes('.material-symbols-rounded')) {
  css += `\n/* ICON CLASS */\n.material-symbols-rounded {\n  font-variation-settings: 'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24;\n}\n`;
}

// Add M3 typography utility classes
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

// Update specific elements to use M3 classes and tints
css = css.replace(/\.play-btn {[\s\S]*?}/, `.play-btn {
  width: 56px;
  height: 56px;
  border-radius: 16px; /* Squircle FAB */
  background-color: var(--md-sys-color-primary-container);
  color: var(--md-sys-color-on-primary-container);
  border: none;
  font-size: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  /* Level 3 Tint & Shadow */
  background-image: linear-gradient(var(--md-sys-elevation-3), var(--md-sys-elevation-3));
  box-shadow: 0px 4px 8px 3px rgba(0, 0, 0, 0.15);
  transition: all 0.2s cubic-bezier(0.2, 0, 0, 1);
}`);

css = css.replace(/\.btn-export {[\s\S]*?}/, `.btn-export {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 10px 24px;
  border: none;
  border-radius: 9999px; /* Pill shape */
  background-color: var(--md-sys-color-primary);
  color: var(--md-sys-color-on-primary);
  font-family: 'Roboto', sans-serif;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  margin-top: auto;
  transition: all 0.2s cubic-bezier(0.2, 0, 0, 1);
  /* Level 1 elevation */
  background-image: linear-gradient(var(--md-sys-elevation-1), var(--md-sys-elevation-1));
  box-shadow: 0px 1px 3px 1px rgba(0, 0, 0, 0.15);
}`);

css = css.replace(/\.icon-card {[\s\S]*?}/, `.icon-card {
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
  /* Level 1 Tint */
  background-image: linear-gradient(var(--md-sys-elevation-1), var(--md-sys-elevation-1));
}`);

css = css.replace(/\.icon-card:hover {[\s\S]*?}/, `.icon-card:hover {
  /* Level 2 Tint on hover */
  background-image: linear-gradient(var(--md-sys-elevation-2), var(--md-sys-elevation-2));
  transform: translateY(-2px);
  box-shadow: 0px 2px 6px 2px rgba(0, 0, 0, 0.15);
}`);

css = css.replace(/\.icon-card\.selected {[\s\S]*?}/, `.icon-card.selected {
  background-color: var(--md-sys-color-primary-container);
  color: var(--md-sys-color-on-primary-container);
  /* Level 2 Tint */
  background-image: linear-gradient(var(--md-sys-elevation-2), var(--md-sys-elevation-2));
}`);

css = css.replace(/\.details-panel {[\s\S]*?}/, `.details-panel {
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
  /* Level 1 Tint for Sidebar/Panel */
  background-image: linear-gradient(var(--md-sys-elevation-1), var(--md-sys-elevation-1));
  box-shadow: -4px 0 16px rgba(0, 0, 0, 0.1);
}`);

css = css.replace(/\.playback-controls {[\s\S]*?}/, `.playback-controls {
  background-color: var(--md-sys-color-surface);
  border: none;
  border-radius: 16px;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  /* Level 1 Tint */
  background-image: linear-gradient(var(--md-sys-elevation-1), var(--md-sys-elevation-1));
}`);

css = css.replace(/\.info-card {[\s\S]*?}/, `.info-card {
  background-color: var(--md-sys-color-surface);
  border: none;
  border-radius: 12px;
  padding: 8px 10px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  text-align: center;
  /* Level 1 Tint */
  background-image: linear-gradient(var(--md-sys-elevation-1), var(--md-sys-elevation-1));
}`);

css = css.replace(/\.color-row {[\s\S]*?}/g, `.color-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background-color: var(--md-sys-color-surface);
  border: none;
  border-radius: 12px;
  padding: 8px 10px;
  transition: all 0.2s cubic-bezier(0.2, 0, 0, 1);
  /* Level 1 Tint */
  background-image: linear-gradient(var(--md-sys-elevation-1), var(--md-sys-elevation-1));
}`);

css = css.replace(/\.color-row:hover {[\s\S]*?}/, `.color-row:hover {
  background-image: linear-gradient(var(--md-sys-elevation-2), var(--md-sys-elevation-2));
}`);

css = css.replace(/\.search-bar {[\s\S]*?}/, `.search-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  background-color: var(--md-sys-color-surface);
  border-radius: 9999px; /* Pill shape */
  height: 56px;
  padding: 0 20px;
  flex: 1;
  max-width: 500px;
  transition: all 0.2s cubic-bezier(0.2, 0, 0, 1);
  border: none;
  /* Level 3 Tint for Search Bar */
  background-image: linear-gradient(var(--md-sys-elevation-3), var(--md-sys-elevation-3));
}`);

css = css.replace(/\.search-bar:focus-within {[\s\S]*?}/, `.search-bar:focus-within {
  /* Level 4 Tint */
  background-image: linear-gradient(var(--md-sys-elevation-4), var(--md-sys-elevation-4));
}`);

css = css.replace(/\.sidebar {[\s\S]*?}/, `.sidebar {
  width: 80px; /* Wider for M3 Nav Rail */
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 20px;
  background-color: var(--md-sys-color-surface);
  flex-shrink: 0;
  gap: 12px;
  /* Level 2 Tint typically for Nav Rails */
  background-image: linear-gradient(var(--md-sys-elevation-2), var(--md-sys-elevation-2));
}`);

css = css.replace(/\.nav-item {[\s\S]*?}/, `.nav-item {
  width: 56px;
  height: 32px; /* Pill shape for active indicator */
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
  cursor: pointer;
  color: var(--md-sys-color-on-surface-variant);
  transition: all 0.2s cubic-bezier(0.2, 0, 0, 1);
}`);

css = css.replace(/\.nav-item:hover {[\s\S]*?}/, `.nav-item:hover {
  background-color: var(--md-sys-color-surface-variant);
}`);

css = css.replace(/\.nav-item\.active {[\s\S]*?}/, `.nav-item.active {
  color: var(--md-sys-color-on-secondary-container);
  background-color: var(--md-sys-color-secondary-container); /* Usually secondary container for nav */
}`);

// Logo Typography M3 update
css = css.replace(/\.logo h1 {[\s\S]*?}/, `.logo h1 {
  font-size: 22px; /* M3 Title */
  line-height: 28px;
  font-weight: 500;
  color: var(--md-sys-color-on-surface);
  white-space: nowrap;
}`);

css = css.replace(/\.logo-icon {[\s\S]*?}/, `.logo-icon {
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

// Preview Box (Level 0 / Neutral)
css = css.replace(/\.preview-box {[\s\S]*?}/, `.preview-box {
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--md-sys-color-surface-variant);
  border: none;
  border-radius: 16px;
  padding: 16px;
}`);

// Search input typography
css = css.replace(/\.search-bar input {[\s\S]*?}/, `.search-bar input {
  background: transparent;
  border: none;
  color: var(--md-sys-color-on-surface);
  font-size: 16px; /* M3 Body */
  line-height: 24px;
  font-family: inherit;
  outline: none;
  width: 100%;
}`);

// Headers in panel
css = css.replace(/\.panel-header h2 {[\s\S]*?}/, `.panel-header h2 {
  font-size: 22px; /* M3 Title */
  line-height: 28px;
  font-weight: 500;
  color: var(--md-sys-color-on-surface);
  margin: 0;
}`);

fs.writeFileSync('src/index.css', css);
