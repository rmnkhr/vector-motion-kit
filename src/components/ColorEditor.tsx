import { useMemo, useState } from 'react';
import type { VectorDrawable, VNode, VPath, ColorOverrides } from '../parser/types';
import { useTheme } from '../theme/ThemeContext';

interface ColorEditorProps {
    drawable: VectorDrawable | null;
    colorOverrides: ColorOverrides;
    onColorChange: (pathName: string, property: 'fillColor' | 'strokeColor', color: string) => void;
}

interface ColorEntry {
    pathName: string;
    property: 'fillColor' | 'strokeColor';
    originalColor: string;
}

export default function ColorEditor({ drawable, colorOverrides, onColorChange }: ColorEditorProps) {
    const [collapsed, setCollapsed] = useState(true);
    // Paths without an override are drawn in the theme's color, so show that.
    const { colors } = useTheme();

    const colorEntries = useMemo(() => {
        if (!drawable) return [];
        const entries: ColorEntry[] = [];
        collectColors(drawable.children, entries);
        return entries;
    }, [drawable]);

    if (!drawable || colorEntries.length === 0) {
        return (
            <div className="color-editor">
                <h3 className="section-title">🎨 Colors</h3>
                <p className="empty-text">No colors to edit. Upload an AVD file.</p>
            </div>
        );
    }

    const autocolor = (e: React.MouseEvent) => {
        e.stopPropagation();
        colorEntries.forEach(entry => {
            const h = Math.floor(Math.random() * 360);
            const s = 60 + Math.random() * 40; // 60-100%
            const l = 75 + Math.random() * 15; // 75-90%
            
            // HSL to HEX inline calculation
            const lNormalized = l / 100;
            const a = (s * Math.min(lNormalized, 1 - lNormalized)) / 100;
            const f = (n: number) => {
                const k = (n + h / 30) % 12;
                const color = lNormalized - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
                return Math.round(255 * color).toString(16).padStart(2, '0');
            };
            const hex = `#${f(0)}${f(8)}${f(4)}`;
            
            onColorChange(entry.pathName, entry.property, hex);
        });
    };

    return (
        <div className="color-editor">
            <div
                className="color-editor-toggle"
                onClick={() => setCollapsed(c => !c)}
            >
                <h3 className="section-title">🎨 Color Override</h3>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <button
                        onClick={autocolor}
                        className="speed-btn"
                        style={{ margin: 0 }}
                    >
                        Colorize
                    </button>
                    <span className={`material-symbols-rounded color-editor-chevron ${collapsed ? '' : 'open'}`}>
                        expand_more
                    </span>
                </div>
            </div>
            {!collapsed && (
                <div className="color-list">
                    {colorEntries.map((entry, i) => {
                        const override = colorOverrides.get(entry.pathName);
                        const overrideColor = (entry.property === 'fillColor'
                            ? override?.fillColor
                            : override?.strokeColor);
                        const currentColor = overrideColor || colors.onSurface || entry.originalColor;

                        return (
                            <div key={`${entry.pathName}-${entry.property}-${i}`} className="color-row">
                                <div className="color-info">
                                    <span className="color-path-name">{entry.pathName || `path_${i}`}</span>
                                    <span className="color-property">{entry.property === 'fillColor' ? 'Fill' : 'Stroke'}</span>
                                </div>
                                <div className="color-input-group">
                                    <input
                                        type="color"
                                        value={toHex6(currentColor)}
                                        onChange={(e) => onColorChange(entry.pathName, entry.property, e.target.value)}
                                        className="color-picker"
                                    />
                                    <span className="color-hex">{toHex6(currentColor)}</span>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

function collectColors(children: VNode[], entries: ColorEntry[]) {
    for (const child of children) {
        if (child.type === 'path') {
            const path = child as VPath;
            if (path.fillColor && path.name) {
                entries.push({
                    pathName: path.name,
                    property: 'fillColor',
                    originalColor: path.fillColor,
                });
            }
            if (path.strokeColor && path.name) {
                entries.push({
                    pathName: path.name,
                    property: 'strokeColor',
                    originalColor: path.strokeColor,
                });
            }
        }
        if (child.type === 'group') {
            collectColors(child.children, entries);
        }
    }
}

function toHex6(color: string): string {
    if (!color) return '#000000';
    let c = color.trim().toLowerCase();

    // Resource aliases often used in AVD XML.
    const resourceMap: Record<string, string> = {
        '@android:color/white': '#ffffff',
        '@android:color/black': '#000000',
        '@android:color/transparent': '#000000',
        '@color/white': '#ffffff',
        '@color/black': '#000000',
        '@color/transparent': '#000000',
    };
    if (resourceMap[c]) return resourceMap[c];

    // Common CSS named colors we expect in vector assets.
    const namedMap: Record<string, string> = {
        white: '#ffffff',
        black: '#000000',
        transparent: '#000000',
    };
    if (namedMap[c]) return namedMap[c];

    if (c.startsWith('#')) {
        // #RGBA / #ARGB-like shorthand
        if (c.length === 5) {
            return `#${c[1]}${c[1]}${c[2]}${c[2]}${c[3]}${c[3]}`;
        }
        // #RGB
        if (c.length === 4) {
            return `#${c[1]}${c[1]}${c[2]}${c[2]}${c[3]}${c[3]}`;
        }
        // #RRGGBBAA -> ignore alpha for picker
        if (c.length === 9) {
            return `#${c.slice(1, 7)}`;
        }
        if (c.length === 7) return c;
    }

    // rgb(25 28 32) / rgb(25, 28, 32) — theme colors come in this form.
    const rgb = c.match(/^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/);
    if (rgb) {
        return '#' + rgb.slice(1, 4).map(n => Math.min(255, +n).toString(16).padStart(2, '0')).join('');
    }

    return '#000000';
}
