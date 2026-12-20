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
    const json = new TextEncoder().encode(JSON.stringify(project));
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
