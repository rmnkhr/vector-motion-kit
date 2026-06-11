// ─── Mesh-gradient shared types & math ──────────────────────────────────────
//
// Framework-free helpers shared by the React page and the WebGL renderer.

export interface MeshPoint {
    x: number; // 0–1 normalized
    y: number; // 0–1 normalized
    color: string; // hex, e.g. "#E040FB"
}

export type MeshGrid = MeshPoint[][];

export function hexToRgb(hex: string): [number, number, number] {
    const h = hex.replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// Catmull-Rom basis — smooth (C1) interpolation through four control values.
export function catmull(p0: number, p1: number, p2: number, p3: number, t: number): number {
    const t2 = t * t, t3 = t2 * t;
    return 0.5 * (
        2 * p1 +
        (-p0 + p2) * t +
        (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
        (-p0 + 3 * p1 - 3 * p2 + p3) * t3
    );
}

// Bicubic (Catmull-Rom) sampler shared by position and color lookups. `s`/`t`
// are continuous coarse coordinates: s ∈ [0, rows-1], t ∈ [0, cols-1]. `get`
// reads a scalar field off the grid. This is the exact interpolation Android's
// MeshGradientPainter uses with `hasBicubicColor = true`, so the web canvas and
// the Android render match.
function sampleBicubic(grid: MeshGrid, s: number, t: number, get: (r: number, c: number) => number): number {
    const rows = grid.length, cols = grid[0].length;
    let ri = Math.floor(s); if (ri > rows - 2) ri = rows - 2; if (ri < 0) ri = 0;
    let cj = Math.floor(t); if (cj > cols - 2) cj = cols - 2; if (cj < 0) cj = 0;
    const fs = s - ri, ft = t - cj;
    const cR = (i: number) => (i < 0 ? 0 : i > rows - 1 ? rows - 1 : i);
    const cC = (j: number) => (j < 0 ? 0 : j > cols - 1 ? cols - 1 : j);
    const row = (rr: number) => catmull(
        get(cR(ri - 1 + rr), cC(cj - 1)),
        get(cR(ri - 1 + rr), cC(cj)),
        get(cR(ri - 1 + rr), cC(cj + 1)),
        get(cR(ri - 1 + rr), cC(cj + 2)),
        ft,
    );
    return catmull(row(0), row(1), row(2), row(3), fs);
}

// Smooth (Catmull-Rom) position lookup on the control grid. Used so the mesh
// geometry and the dot overlay ride the same smooth surface as the gradient.
export function samplePos(grid: MeshGrid, s: number, t: number): { x: number; y: number } {
    return {
        x: sampleBicubic(grid, s, t, (r, c) => grid[r][c].x),
        y: sampleBicubic(grid, s, t, (r, c) => grid[r][c].y),
    };
}

// Smooth (Catmull-Rom) color lookup, one channel at a time, returned as 0–1 RGB.
// Catmull-Rom can overshoot, so each channel is clamped — the same mild
// oversaturation you'd see on Android.
const rgbCache = new Map<string, [number, number, number]>();
function cachedRgb(hex: string): [number, number, number] {
    let v = rgbCache.get(hex);
    if (!v) { v = hexToRgb(hex); rgbCache.set(hex, v); }
    return v;
}
export function sampleColorRGB(grid: MeshGrid, s: number, t: number): [number, number, number] {
    const ch = (k: 0 | 1 | 2) =>
        Math.max(0, Math.min(1, sampleBicubic(grid, s, t, (r, c) => cachedRgb(grid[r][c].color)[k] / 255)));
    return [ch(0), ch(1), ch(2)];
}

// ─── Color generation (ported from the Android app) ─────────────────────────
//
// Color-harmony schemes expressed as hue offsets (degrees) from a base hue.
// Sampling from one scheme keeps a mesh cohesive instead of mixing clashing hues.
const HARMONY_SCHEMES: number[][] = [
    [0, 30, -30, 15, -15], // analogous
    [0, 180, 30, 150],     // complementary
    [0, 120, 240],         // triadic
    [0, 150, 210],         // split-complementary
    [0, 90, 180, 270],     // tetradic
];

function hsvToHex(h: number, s: number, v: number): string {
    const c = v * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = v - c;
    let r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; }
    else if (h < 120) { r = x; g = c; }
    else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; }
    else if (h < 300) { r = x; b = c; }
    else { r = c; b = x; }
    const to = (n: number) => Math.round((n + m) * 255).toString(16).padStart(2, '0');
    return `#${to(r)}${to(g)}${to(b)}`.toUpperCase();
}

// Generates `count` cohesive colors: one random base hue + scheme, a small
// palette, then a color per vertex sampled from it. Mirrors the Android
// `generateMeshColors`.
export function generateMeshColors(count: number): string[] {
    const baseHue = Math.random() * 360;
    const scheme = HARMONY_SCHEMES[Math.floor(Math.random() * HARMONY_SCHEMES.length)];
    const palette = scheme.map(offset =>
        hsvToHex(
            (baseHue + offset + 360) % 360,
            0.55 + Math.random() * 0.30,
            0.78 + Math.random() * 0.17,
        ),
    );
    return Array.from({ length: count }, () => palette[Math.floor(Math.random() * palette.length)]);
}
