import { useMemo, useState } from 'react';
import type { VectorDrawable, VNode, VPath, ColorOverrides } from '../parser/types';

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

    return (
        <div className="color-editor">
            <button
                className="color-editor-toggle"
                onClick={() => setCollapsed(c => !c)}
            >
                <h3 className="section-title">🎨 Color Override</h3>
                <span className={`material-symbols-rounded color-editor-chevron ${collapsed ? '' : 'open'}`}>
                    expand_more
                </span>
            </button>
            {!collapsed && (
                <div className="color-list">
                    {colorEntries.map((entry, i) => {
                        const override = colorOverrides.get(entry.pathName);
                        const overrideColor = (entry.property === 'fillColor'
                            ? override?.fillColor
                            : override?.strokeColor);
                        const currentColor = overrideColor || entry.originalColor;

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

    return '#000000';
}
