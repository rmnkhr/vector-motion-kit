/**
 * Material Symbols glyph loading.
 *
 * Glyph SVGs are served by fonts.gstatic.com with CORS enabled, in a 960-unit
 * viewBox (0 -960 960 960). They are converted here to the 24×24 viewport the
 * engine and Android vector drawables use.
 */

export type SymbolStyle = 'rounded' | 'outlined' | 'sharp';

export interface GlyphOptions {
    style: SymbolStyle;
    fill: boolean;
}

export interface CatalogIcon {
    name: string;
    popularity: number;
    tags: string;
    /** 1: `${name}_off` exists, 2: this is the `_off` of an existing base, 0: neither */
    pair: 0 | 1 | 2;
}

export const STYLE_FONT_FAMILY: Record<SymbolStyle, string> = {
    rounded: 'Material Symbols Rounded',
    outlined: 'Material Symbols Outlined',
    sharp: 'Material Symbols Sharp',
};

let catalogPromise: Promise<CatalogIcon[]> | null = null;

export function loadCatalog(): Promise<CatalogIcon[]> {
    catalogPromise ??= fetch('/material-symbols/catalog.json')
        .then(r => {
            if (!r.ok) throw new Error(`catalog: ${r.status}`);
            return r.json();
        })
        .then((data: { icons: [string, number, string, number][] }) =>
            data.icons.map(([name, popularity, tags, pair]) => ({ name, popularity, tags, pair: pair as 0 | 1 | 2 })),
        );
    catalogPromise.catch(() => { catalogPromise = null; });
    return catalogPromise;
}

/** Load the icon font for a style so the picker grid can show its glyphs. */
export function ensureSymbolFont(style: SymbolStyle) {
    const id = `ms-font-${style}`;
    if (document.getElementById(id)) return;
    const family = STYLE_FONT_FAMILY[style].replace(/ /g, '+');
    const link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?family=${family}:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200`;
    document.head.appendChild(link);
}

export function glyphUrl(name: string, { style, fill }: GlyphOptions): string {
    return `https://fonts.gstatic.com/s/i/short-term/release/materialsymbols${style}/${name}/${fill ? 'fill1' : 'default'}/24px.svg`;
}

const glyphCache = new Map<string, Promise<Glyph>>();

export interface Glyph {
    name: string;
    /** Absolute path data in the 24×24 viewport (M, L, Q, C, Z only). */
    pathData: string;
    /** Every on-curve and control point, for geometry analysis. */
    points: [number, number][];
}

export function loadGlyph(name: string, opts: GlyphOptions): Promise<Glyph> {
    const url = glyphUrl(name, opts);
    let p = glyphCache.get(url);
    if (!p) {
        p = fetch(url)
            .then(r => {
                if (!r.ok) throw new Error(`${name}: ${r.status}`);
                return r.text();
            })
            .then(svg => {
                const d = svg.match(/\sd="([^"]+)"/)?.[1];
                if (!d) throw new Error(`${name}: no path in SVG`);
                return { name, ...convertMaterialPath(d) };
            });
        p.catch(() => glyphCache.delete(url));
        glyphCache.set(url, p);
    }
    return p;
}

const fmt = (v: number) => String(Math.round(v * 100) / 100);

/**
 * Convert a Material Symbols path (relative commands, 960 grid) to an absolute
 * 24×24 path. Degenerate subpaths (a lone moveto + close) are dropped.
 */
export function convertMaterialPath(d: string): { pathData: string; points: [number, number][] } {
    const toks = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/g) ?? [];
    let i = 0, cx = 0, cy = 0, sx = 0, sy = 0;
    let lqx: number | null = null, lqy = 0, lcx: number | null = null, lcy = 0;
    let cmd = '';
    const subpaths: { parts: string[]; points: [number, number][] }[] = [];
    let cur: { parts: string[]; points: [number, number][] } | null = null;

    const num = () => parseFloat(toks[i++]);
    const isNum = () => i < toks.length && !/[a-zA-Z]/.test(toks[i]);
    const P = (x: number, y: number): [number, number] => [x / 40, (y + 960) / 40];
    const emit = (c: string, ...pts: [number, number][]) => {
        const mapped = pts.map(([x, y]) => P(x, y));
        cur!.points.push(...mapped);
        cur!.parts.push(`${c} ${mapped.map(([x, y]) => `${fmt(x)} ${fmt(y)}`).join(' ')}`);
    };

    while (i < toks.length) {
        if (!isNum()) cmd = toks[i++];
        const rel = cmd === cmd.toLowerCase();
        const C = cmd.toUpperCase();
        const ox = rel ? cx : 0, oy = rel ? cy : 0;
        if (C !== 'Q' && C !== 'T') lqx = null;
        if (C !== 'C' && C !== 'S') lcx = null;

        switch (C) {
            case 'Z':
                cur?.parts.push('Z');
                cx = sx; cy = sy;
                break;
            case 'M':
                cx = ox + num(); cy = oy + num(); sx = cx; sy = cy;
                cur = { parts: [], points: [] };
                subpaths.push(cur);
                emit('M', [cx, cy]);
                cmd = rel ? 'l' : 'L';
                break;
            case 'L': cx = ox + num(); cy = oy + num(); emit('L', [cx, cy]); break;
            case 'H': cx = ox + num(); emit('L', [cx, cy]); break;
            case 'V': cy = oy + num(); emit('L', [cx, cy]); break;
            case 'Q': {
                const qx = ox + num(), qy = oy + num();
                cx = ox + num(); cy = oy + num();
                emit('Q', [qx, qy], [cx, cy]);
                lqx = qx; lqy = qy;
                break;
            }
            case 'T': {
                const qx: number = lqx === null ? cx : 2 * cx - lqx;
                const qy: number = lqx === null ? cy : 2 * cy - lqy;
                cx = ox + num(); cy = oy + num();
                emit('Q', [qx, qy], [cx, cy]);
                lqx = qx; lqy = qy;
                break;
            }
            case 'C': {
                const x1 = ox + num(), y1 = oy + num(), x2 = ox + num(), y2 = oy + num();
                cx = ox + num(); cy = oy + num();
                emit('C', [x1, y1], [x2, y2], [cx, cy]);
                lcx = x2; lcy = y2;
                break;
            }
            case 'S': {
                const x1 = lcx === null ? cx : 2 * cx - lcx;
                const y1 = lcx === null ? cy : 2 * cy - lcy;
                const x2 = ox + num(), y2 = oy + num();
                cx = ox + num(); cy = oy + num();
                emit('C', [x1, y1], [x2, y2], [cx, cy]);
                lcx = x2; lcy = y2;
                break;
            }
            default:
                throw new Error(`Unsupported path command "${cmd}"`);
        }
    }

    const kept = subpaths.filter(s => s.parts.length > 2 || s.parts[s.parts.length - 1] !== 'Z');
    return {
        pathData: kept.map(s => s.parts.join(' ')).join(' '),
        points: kept.flatMap(s => s.points),
    };
}
