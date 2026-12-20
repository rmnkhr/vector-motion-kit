import { useEffect, useState } from 'react';
import type { ColorOverrides } from '../parser/types';

/**
 * "Edit in NeoShapeShifter": a plain link that carries the project itself.
 *
 * The .shapeshifter JSON is deflate-raw compressed, base64url encoded and put in
 * the fragment: `https://neoshapeshifter.web.app/#project=<data>`. The fragment
 * never reaches a server, needs no pop-up or cross-window messaging, and the
 * link can be shared. Typical icons come to 1–3 KB of URL.
 */
export const NEO_SHAPESHIFTER_URL: string =
    import.meta.env.VITE_NEOSHAPESHIFTER_URL || 'https://neoshapeshifter.web.app';

export async function neoShapeShifterUrl(project: object): Promise<string> {
    const doc = 'layers' in project ? withVisibleCanvas(project as { layers: { vectorLayer: unknown } }) : project;
    const json = new TextEncoder().encode(JSON.stringify(doc));
    const stream = new Blob([json]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    const data = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const url = new URL('/', NEO_SHAPESHIFTER_URL);
    url.hash = `project=${data}`;
    return url.toString();
}

/** The NeoShapeShifter link for a project, or null while it is being built. */
export function useNeoShapeShifterUrl(project: object | null): string | null {
    const [url, setUrl] = useState<string | null>(null);
    useEffect(() => {
        if (!project) { setUrl(null); return; }
        let live = true;
        neoShapeShifterUrl(project).then(u => { if (live) setUrl(u); });
        return () => { live = false; };
    }, [project]);
    return url;
}

/** Relative luminance (0–1) of a #rgb, #rrggbb or #aarrggbb color, or null. */
function luminance(color: string): number | null {
    let hex = color.trim().replace(/^#/, '');
    if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
    if (hex.length === 8) hex = hex.slice(2);
    if (!/^[0-9a-f]{6}$/i.test(hex)) return null;
    const [r, g, b] = [0, 2, 4].map(i => {
        const c = parseInt(hex.slice(i, i + 2), 16) / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Picks a NeoShapeShifter canvas the icon is visible on. Gallery icons are
 * often white on a dark canvas; without a dark canvasColor they would vanish
 * on Neo's white one. Only the editor background changes, never the icon.
 */
export function withVisibleCanvas<T extends { layers: { vectorLayer: unknown } }>(doc: T): T {
    const vl = doc.layers.vectorLayer as Record<string, unknown>;
    const lums: number[] = [];
    const visit = (layer: Record<string, unknown>) => {
        for (const key of ['fillColor', 'strokeColor']) {
            const l = typeof layer[key] === 'string' ? luminance(layer[key] as string) : null;
            if (l !== null) lums.push(l);
        }
        const children = layer.children;
        if (Array.isArray(children)) children.forEach(c => visit(c as Record<string, unknown>));
    };
    visit(vl);
    if (!lums.length) return doc;
    const canvas = typeof vl.canvasColor === 'string' ? luminance(vl.canvasColor) : 1; // Neo's default is white
    const allLight = lums.every(l => l > 0.6);
    const allDark = lums.every(l => l < 0.4);
    let next: string | null | undefined;
    if (allLight && (canvas === null || canvas > 0.4)) next = '#000000';
    else if (allDark && canvas !== null && canvas < 0.6) next = null; // back to Neo's white
    if (next === undefined) return doc;
    const copy = structuredClone(doc);
    const cvl = copy.layers.vectorLayer as Record<string, unknown>;
    if (next === null) delete cvl.canvasColor; else cvl.canvasColor = next;
    return copy;
}

/** Returns a copy of a ShapeShifter doc with the inspector's color overrides applied. */
export function applyColorOverrides<T extends { layers: { vectorLayer: unknown } }>(
    doc: T,
    overrides: ColorOverrides | undefined,
): T {
    if (!overrides || overrides.size === 0) return doc;
    const copy = structuredClone(doc);
    const visit = (layer: Record<string, unknown>) => {
        const o = typeof layer.name === 'string' ? overrides.get(layer.name) : undefined;
        if (o?.fillColor) layer.fillColor = o.fillColor;
        if (o?.strokeColor) layer.strokeColor = o.strokeColor;
        const children = layer.children;
        if (Array.isArray(children)) children.forEach(c => visit(c as Record<string, unknown>));
    };
    visit(copy.layers.vectorLayer as Record<string, unknown>);
    return copy;
}
