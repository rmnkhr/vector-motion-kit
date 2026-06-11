import React, { useRef, useEffect, useState, useCallback, useMemo } from 'react';
import { init as initGL, render as renderGL, dispose as disposeGL, type GLContext } from './meshGradientGL';
import { generateMeshColors, type MeshPoint, type MeshGrid } from './meshGradientMath';
import MeshCopyModal from './MeshCopyModal';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function hslToHex(h: number, s: number, l: number): string {
    l /= 100;
    const a = s * Math.min(l, 1 - l) / 100;
    const f = (n: number) => {
        const k = (n + h / 30) % 12;
        const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
        return Math.round(255 * color).toString(16).padStart(2, '0');
    };
    return `#${f(0)}${f(8)}${f(4)}`;
}

function buildDefaultGrid(rows: number, cols: number): MeshGrid {
    // Cohesive harmony palette, generated like the Android app's generateMeshColors.
    const colors = generateMeshColors(rows * cols);
    const grid: MeshGrid = [];
    for (let r = 0; r < rows; r++) {
        const row: MeshPoint[] = [];
        for (let c = 0; c < cols; c++) {
            row.push({
                x: c / (cols - 1),
                y: r / (rows - 1),
                color: colors[r * cols + c],
            });
        }
        grid.push(row);
    }
    return grid;
}

// Default mesh, taken verbatim from the Android app (the SwiftUI 4×4 example).
// Row-major; Apple system colors. Shown on load and restored by "Reset".
const EXAMPLE_COLS = 4;
const EXAMPLE_ROWS = 4;
const EXAMPLE_POINTS: [number, number][] = [
    [0.0, 0.0], [0.3, 0.0], [0.7, 0.0], [1.0, 0.0],
    [0.0, 0.3], [0.2, 0.4], [0.7, 0.2], [1.0, 0.3],
    [0.0, 0.7], [0.3, 0.8], [0.7, 0.6], [1.0, 0.7],
    [0.0, 1.0], [0.3, 1.0], [0.7, 1.0], [1.0, 1.0],
];
const EXAMPLE_COLORS: string[] = [
    '#AF52DE', '#5856D6', '#AF52DE', '#FFCC00', // purple, indigo, purple, yellow
    '#FF2D55', '#AF52DE', '#FF2D55', '#FFCC00', // pink, purple, pink, yellow
    '#FF9500', '#FF2D55', '#FFCC00', '#FF9500', // orange, pink, yellow, orange
    '#FFCC00', '#FF9500', '#FF2D55', '#AF52DE', // yellow, orange, pink, purple
];

function buildExampleGrid(): MeshGrid {
    const grid: MeshGrid = [];
    for (let r = 0; r < EXAMPLE_ROWS; r++) {
        const row: MeshPoint[] = [];
        for (let c = 0; c < EXAMPLE_COLS; c++) {
            const i = r * EXAMPLE_COLS + c;
            row.push({ x: EXAMPLE_POINTS[i][0], y: EXAMPLE_POINTS[i][1], color: EXAMPLE_COLORS[i] });
        }
        grid.push(row);
    }
    return grid;
}

// ─── Component ────────────────────────────────────────────────────────────────

const HANDLE_R = 10;

const MeshGradientPage: React.FC = () => {
    const [rows, setRows] = useState(EXAMPLE_ROWS);
    const [cols, setCols] = useState(EXAMPLE_COLS);
    const [grid, setGrid] = useState<MeshGrid>(() => buildExampleGrid());
    const [showPoints, setShowPoints] = useState(true);
    const [showHandles, setShowHandles] = useState(true);
    const [constrainEdge, setConstrainEdge] = useState(true);
    const [selectedPoint, setSelectedPoint] = useState<[number, number] | null>([0, 0]);
    const [dragging, setDragging] = useState<[number, number] | null>(null);
    const [showCopy, setShowCopy] = useState(false);
    const [device, setDevice] = useState<'phone' | 'tablet'>('phone');
    const [sheetOpen, setSheetOpen] = useState(false); // mobile parameters bottom sheet

    const displayRef = useRef<HTMLCanvasElement | null>(null);
    const containerRef = useRef<HTMLDivElement | null>(null);
    const cardRef = useRef<HTMLDivElement | null>(null);
    const glRef = useRef<GLContext | null>(null);
    const [canvasSize, setCanvasSize] = useState({ w: 600, h: 480 });
    // Available space inside the card (content box, excludes the 40px padding).
    const [cardSize, setCardSize] = useState({ w: 600, h: 480 });

    // Device-shaped viewport: fit a phone (9:19.5) or tablet (3:4) box into the
    // available card space, centered ("contain"). The canvas + handles then size
    // themselves to this via the existing ResizeObserver on the viewport.
    const deviceSize = useMemo(() => {
        const ar = device === 'phone' ? 9 / 19.5 : 3 / 4; // width / height
        const { w, h } = cardSize;
        if (w <= 0 || h <= 0) return { w: 0, h: 0 };
        return w / h > ar
            ? { w: Math.round(h * ar), h }   // height-bound
            : { w, h: Math.round(w / ar) };  // width-bound
    }, [device, cardSize]);

    // Refs for direct canvas access during drag (no React re-render overhead)
    const gridRef = useRef<MeshGrid>(grid);
    const draggingRef = useRef<[number, number] | null>(null);
    const showPointsRef = useRef(showPoints);
    const constrainRef = useRef(constrainEdge);
    const animatingRef = useRef(false);
    const rafRef = useRef<number | null>(null);
    gridRef.current = grid;
    showPointsRef.current = showPoints;
    constrainRef.current = constrainEdge;

    // ── Draw canvas via the WebGL mesh renderer ───────────────────────────────
    const renderCanvas = useCallback((g: MeshGrid, sp: boolean) => {
        const ctx = glRef.current;
        if (!ctx) return;
        renderGL(ctx, g, sp, window.devicePixelRatio || 1);
    }, []);

    // Initialize WebGL once for the (stable) canvas element; dispose on unmount.
    useEffect(() => {
        const canvas = displayRef.current;
        if (!canvas) return;
        glRef.current = initGL(canvas);
        // Paint immediately in case the size was already measured before init.
        renderCanvas(gridRef.current, showPointsRef.current);
        return () => {
            if (glRef.current) disposeGL(glRef.current);
            glRef.current = null;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        const el = containerRef.current;
        if (!el) return;
        const obs = new ResizeObserver(entries => {
            const { width, height } = entries[0].contentRect;
            setCanvasSize({ w: Math.floor(width), h: Math.floor(height) });
        });
        obs.observe(el);
        return () => obs.disconnect();
    }, []);

    // Measure the card's available space so we can fit the device box into it.
    useEffect(() => {
        const el = cardRef.current;
        if (!el) return;
        const obs = new ResizeObserver(entries => {
            const { width, height } = entries[0].contentRect;
            setCardSize({ w: Math.floor(width), h: Math.floor(height) });
        });
        obs.observe(el);
        return () => obs.disconnect();
    }, []);

    // Size the WebGL backing store to the CSS size × device-pixel-ratio so the
    // gradient stays crisp on HiDPI. toNorm and the SVG overlay use CSS pixels,
    // so they are unaffected by the backing-store resolution.
    useEffect(() => {
        const canvas = displayRef.current;
        if (!canvas) return;
        const dpr = window.devicePixelRatio || 1;
        canvas.width = Math.round(canvasSize.w * dpr);
        canvas.height = Math.round(canvasSize.h * dpr);
        // Resizing the canvas clears its buffer — repaint immediately.
        renderCanvas(gridRef.current, showPointsRef.current);
    }, [canvasSize, renderCanvas]);

    const changeGrid = useCallback((newRows: number, newCols: number) => {
        setRows(newRows);
        setCols(newCols);
        setGrid(buildDefaultGrid(newRows, newCols));
        setSelectedPoint([0, 0]);
    }, []);

    // Restore the Android example (positions + colors + 4×4 grid), like the
    // Android app's Reset button.
    const loadExample = useCallback(() => {
        setRows(EXAMPLE_ROWS);
        setCols(EXAMPLE_COLS);
        setGrid(buildExampleGrid());
        setSelectedPoint([0, 0]);
    }, []);

    // Cohesive harmony-based palette, ported from the Android app: one random
    // base hue + scheme, then a color per vertex sampled from that small palette.
    const shuffleColors = useCallback(() => {
        setGrid(prev => {
            const count = prev.length * prev[0].length;
            const colors = generateMeshColors(count);
            return prev.map((row, r) =>
                row.map((pt, c) => ({ ...pt, color: colors[r * prev[0].length + c] }))
            );
        });
    }, []);

    // ── Whole-mesh "wobble" animation (ported from the Android Animate button) ──
    // Every point eases out to a small random offset, then springs back to where
    // it started. Corners stay pinned and edge points only move along their edge,
    // so the gradient keeps filling the card while the interior ripples. Frames
    // bypass React (gridRef + direct canvas paint) for smoothness.
    const animateMesh = useCallback(() => {
        if (animatingRef.current) return;
        const base = gridRef.current.map(row => row.map(p => ({ ...p })));
        const rows = base.length, cols = base[0].length;
        const WOBBLE = 0.07;
        const targets = base.map((row, r) =>
            row.map((p, c) => {
                const canX = c !== 0 && c !== cols - 1;
                const canY = r !== 0 && r !== rows - 1;
                const angle = Math.random() * Math.PI * 2;
                const mag = WOBBLE * (0.6 + Math.random() * 0.4);
                return { x: p.x + (canX ? Math.cos(angle) * mag : 0), y: p.y + (canY ? Math.sin(angle) * mag : 0) };
            })
        );

        const DUR_OUT = 320, DUR_BACK = 520;
        const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
        // easeOutBack — overshoots slightly past 1 for a gentle bounce.
        const c1 = 1.70158, c3 = c1 + 1;
        const easeOutBack = (t: number) => 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);

        animatingRef.current = true;
        const start = performance.now();
        const tick = (now: number) => {
            const elapsed = now - start;
            let frac: number;
            if (elapsed <= DUR_OUT) frac = easeInOut(elapsed / DUR_OUT);
            else if (elapsed <= DUR_OUT + DUR_BACK) frac = 1 - easeOutBack((elapsed - DUR_OUT) / DUR_BACK);
            else frac = 0;

            const g = base.map((row, r) =>
                row.map((p, c) => ({
                    ...p,
                    x: p.x + (targets[r][c].x - p.x) * frac,
                    y: p.y + (targets[r][c].y - p.y) * frac,
                }))
            );
            gridRef.current = g;
            renderCanvas(g, showPointsRef.current);
            setGrid(g);

            if (elapsed < DUR_OUT + DUR_BACK) {
                rafRef.current = requestAnimationFrame(tick);
            } else {
                gridRef.current = base;
                renderCanvas(base, showPointsRef.current);
                setGrid(base);
                animatingRef.current = false;
                rafRef.current = null;
            }
        };
        rafRef.current = requestAnimationFrame(tick);
    }, [renderCanvas]);

    // Cancel any in-flight animation on unmount.
    useEffect(() => () => { if (rafRef.current != null) cancelAnimationFrame(rafRef.current); }, []);

    // Re-render whenever grid/size/showPoints change (idle state).
    // Skip when dragging — canvas is already painted directly in handleMouseMove.
    useEffect(() => {
        if (draggingRef.current) return;
        renderCanvas(grid, showPoints);
    }, [grid, canvasSize, showPoints, renderCanvas]);

    // ── Drag handling ─────────────────────────────────────────────────────────
    // During drag we update gridRef directly and call renderCanvas without
    // going through setState → re-render → useEffect, giving full-quality
    // output at native speed.

    const toNorm = useCallback((clientX: number, clientY: number) => {
        const canvas = displayRef.current;
        if (!canvas) return { nx: 0, ny: 0 };
        const rect = canvas.getBoundingClientRect();
        return {
            nx: Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)),
            ny: Math.max(0, Math.min(1, (clientY - rect.top) / rect.height)),
        };
    }, []);

    const startDrag = useCallback((r: number, c: number) => {
        setSelectedPoint([r, c]);
        setDragging([r, c]);
        draggingRef.current = [r, c];
    }, []);

    const handleMouseDown = useCallback((e: React.MouseEvent, r: number, c: number) => {
        e.preventDefault();
        e.stopPropagation();
        startDrag(r, c);
    }, [startDrag]);

    const handleTouchStart = useCallback((e: React.TouchEvent, r: number, c: number) => {
        e.stopPropagation();
        startDrag(r, c);
    }, [startDrag]);

    // Shared move logic for both pointer types.
    const applyMove = useCallback((clientX: number, clientY: number) => {
        const dr = draggingRef.current;
        if (!dr) return;
        const [r, c] = dr;
        const { nx, ny } = toNorm(clientX, clientY);

        // Mutate gridRef directly for the canvas render
        const prev = gridRef.current;
        const next = prev.map(row => row.map(p => ({ ...p })));
        const pt = next[r][c];
        const isEdgeX = c === 0 || c === prev[0].length - 1;
        const isEdgeY = r === 0 || r === prev.length - 1;
        if (!constrainRef.current || !isEdgeX) pt.x = nx;
        if (!constrainRef.current || !isEdgeY) pt.y = ny;
        gridRef.current = next;

        // Paint canvas at full quality immediately (bypasses React)
        renderCanvas(next, showPointsRef.current);
        // Also update React state so SVG handles follow the pointer
        setGrid(next);
    }, [toNorm, renderCanvas]);

    const handleMouseMove = useCallback((e: MouseEvent) => applyMove(e.clientX, e.clientY), [applyMove]);

    const handleTouchMove = useCallback((e: TouchEvent) => {
        if (e.touches.length === 0) return;
        e.preventDefault(); // stop the page scrolling/zooming while dragging a point
        applyMove(e.touches[0].clientX, e.touches[0].clientY);
    }, [applyMove]);

    const endDrag = useCallback(() => {
        draggingRef.current = null;
        // Sync ref back to React state — updates handles + panel
        setGrid(gridRef.current);
        setDragging(null);
    }, []);

    useEffect(() => {
        if (!dragging) return;
        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', endDrag);
        // touchmove must be non-passive so preventDefault() can block scrolling.
        window.addEventListener('touchmove', handleTouchMove, { passive: false });
        window.addEventListener('touchend', endDrag);
        window.addEventListener('touchcancel', endDrag);
        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', endDrag);
            window.removeEventListener('touchmove', handleTouchMove);
            window.removeEventListener('touchend', endDrag);
            window.removeEventListener('touchcancel', endDrag);
        };
    }, [dragging, handleMouseMove, handleTouchMove, endDrag]);

    // ── Colors ────────────────────────────────────────────────────────────────

    const updateColor = useCallback((r: number, c: number, color: string) => {
        setGrid(prev => {
            const next = prev.map(row => row.map(p => ({ ...p })));
            next[r][c].color = color;
            return next;
        });
    }, []);

    const paletteColors = useMemo(() => {
        const seen = new Set<string>();
        const out: string[] = [];
        for (const row of grid)
            for (const pt of row)
                if (!seen.has(pt.color)) { seen.add(pt.color); out.push(pt.color); }
        return out;
    }, [grid]);

    // ── Export ────────────────────────────────────────────────────────────────

    const handleExport = useCallback(() => {
        const canvas = displayRef.current;
        if (!canvas) return;
        const a = document.createElement('a');
        a.href = canvas.toDataURL('image/png');
        a.download = 'mesh-gradient.png';
        a.click();
    }, []);

    // Open the copy popup, which shows the real Compose MeshGradientPainter code
    // split into separate sections (imports / painter / mesh box).
    const handleCopyModifier = useCallback(() => setShowCopy(true), []);

    // ── Point helpers ─────────────────────────────────────────────────────────

    const ptPx = (pt: MeshPoint) => ({ x: pt.x * canvasSize.w, y: pt.y * canvasSize.h });
    const sel = selectedPoint;

    return (
        <div className="mesh-page">
            {/* Canvas area */}
            <div className="mesh-canvas-area">
                <div className="mesh-canvas-card">
                    {/* Device switcher lives inside the box, above the mesh device. */}
                    <div className="mesh-device-switch" role="tablist">
                        <button
                            className={`mesh-device-tab${device === 'phone' ? ' active' : ''}`}
                            onClick={() => setDevice('phone')}
                            role="tab"
                            aria-selected={device === 'phone'}
                        >
                            <span className="material-symbols-rounded" style={{ fontSize: 18 }}>smartphone</span>
                            Phone
                        </button>
                        <button
                            className={`mesh-device-tab${device === 'tablet' ? ' active' : ''}`}
                            onClick={() => setDevice('tablet')}
                            role="tab"
                            aria-selected={device === 'tablet'}
                        >
                            <span className="material-symbols-rounded" style={{ fontSize: 18 }}>tablet</span>
                            Tablet
                        </button>
                    </div>

                    {/* Stage holds (and is measured for) the device box below the switcher. */}
                    <div className="mesh-device-stage" ref={cardRef}>
                        <div
                            className={`mesh-device mesh-device--${device}`}
                            style={{ width: deviceSize.w, height: deviceSize.h }}
                        >
                        <div className="mesh-canvas-viewport" ref={containerRef}>
                            {/* Backing-store size is set to CSS size × DPR via ref. */}
                            <canvas
                                ref={displayRef}
                                className="mesh-canvas"
                            />
                        </div>

                        {/* Draggable point handles — toggled by "Show handles".
                            Independent of the "Show points" dot overlay. */}
                        {showHandles && (
                            <svg
                                className="mesh-handles-svg"
                                width={canvasSize.w}
                                height={canvasSize.h}
                                style={{ cursor: dragging ? 'grabbing' : 'default' }}
                            >
                            {grid.map((row, r) => row.map((pt, c) => {
                                const { x, y } = ptPx(pt);
                                const isSel = sel && sel[0] === r && sel[1] === c;
                                return (
                                    <g key={`handle-${r}-${c}`}
                                        onMouseDown={e => handleMouseDown(e, r, c)}
                                        onTouchStart={e => handleTouchStart(e, r, c)}
                                        style={{ cursor: 'grab' }}>
                                        <circle cx={x} cy={y} r={HANDLE_R + 14} fill="transparent" />
                                        <circle
                                            cx={x} cy={y} r={HANDLE_R}
                                            fill={pt.color}
                                            stroke="white"
                                            strokeWidth={isSel ? 2.5 : 2}
                                            style={{
                                                filter: isSel ? `drop-shadow(0 0 6px ${pt.color})` : 'drop-shadow(0 2px 4px rgba(0,0,0,0.2))',
                                                transition: 'r 0.2s, stroke-width 0.2s'
                                            }}
                                        />
                                    </g>
                                );
                            }))}
                        </svg>
                        )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Mobile: floating actions — generate colors + open parameters sheet. */}
            <div className="mesh-fab-row">
                <button className="mesh-fab mesh-fab--icon" onClick={shuffleColors} aria-label="Generate colors" title="Generate colors">
                    <span className="material-symbols-rounded" style={{ fontSize: 22 }}>auto_awesome</span>
                </button>
                <button className="mesh-fab mesh-fab--ext" onClick={() => setSheetOpen(true)}>
                    <span className="material-symbols-rounded" style={{ fontSize: 20 }}>tune</span>
                    Parameters
                </button>
            </div>

            {/* Mobile: dim backdrop behind the sheet (shared player styling). */}
            <div
                className={`details-backdrop ${sheetOpen ? 'open' : ''}`}
                onClick={() => setSheetOpen(false)}
            />

            {/* Controls panel — side panel on desktop, bottom sheet on mobile. */}
            <div className={`mesh-controls ${sheetOpen ? 'open' : ''}`}>
                {/* Sheet grabber + close (mobile only). */}
                <div className="mesh-sheet-header">
                    <span className="mesh-sheet-grabber" />
                    <button className="mesh-sheet-close" onClick={() => setSheetOpen(false)} aria-label="Close parameters">
                        <span className="material-symbols-rounded" style={{ fontSize: 18 }}>close</span>
                    </button>
                </div>
                <div className="mesh-controls-scroll">

                    <section className="mesh-section">
                        <div className="mesh-section-header">
                            <span className="mesh-section-title">Colors</span>
                            <div style={{ display: 'flex', gap: 6 }}>
                                <button className="mesh-icon-btn" title="Shuffle all colors" onClick={shuffleColors}>
                                    <span className="material-symbols-rounded" style={{ fontSize: 18 }}>palette</span>
                                </button>
                                <button className="mesh-icon-btn" title="Randomize selected" onClick={() => {
                                    if (sel) updateColor(sel[0], sel[1], hslToHex(Math.random() * 360, 70, 60));
                                }}>
                                    <span className="material-symbols-rounded" style={{ fontSize: 18 }}>add</span>
                                </button>
                            </div>
                        </div>
                        <div className="mesh-palette-row">
                            {paletteColors.map((color, i) => (
                                <button key={i} className="mesh-palette-swatch" style={{ background: color }}
                                    onClick={() => { if (sel) updateColor(sel[0], sel[1], color); }} />
                            ))}
                        </div>
                    </section>

                    <section className="mesh-section">
                        <div className="mesh-section-header">
                            <span className="mesh-section-title">Points</span>
                            <div style={{ display: 'flex', gap: 6 }}>
                                <button className="mesh-icon-btn" title="Animate mesh" onClick={animateMesh}>
                                    <span className="material-symbols-rounded" style={{ fontSize: 18 }}>auto_awesome</span>
                                </button>
                                <button className="mesh-icon-btn" title="Reset positions" onClick={() => {
                                    setGrid(prev => prev.map((row, r) =>
                                        row.map((pt, c) => ({ ...pt, x: c / (cols - 1), y: r / (rows - 1) }))
                                    ));
                                }}>
                                    <span className="material-symbols-rounded" style={{ fontSize: 18 }}>grid_on</span>
                                </button>
                                <button className="mesh-icon-btn" title="Reset to default layout" onClick={loadExample}>
                                    <span className="material-symbols-rounded" style={{ fontSize: 18 }}>restart_alt</span>
                                </button>
                            </div>
                        </div>
                        <div className="mesh-grid-inputs">
                            <label className="mesh-grid-field">
                                <span>Rows</span>
                                <input type="number" min={2} max={8} value={rows}
                                    onChange={e => changeGrid(Math.max(2, Math.min(8, +e.target.value)), cols)} />
                            </label>
                            <label className="mesh-grid-field">
                                <span>Cols</span>
                                <input type="number" min={2} max={8} value={cols}
                                    onChange={e => changeGrid(rows, Math.max(2, Math.min(8, +e.target.value)))} />
                            </label>
                        </div>
                        <label className="mesh-switch-row">
                            <span>Show handles</span>
                            <input type="checkbox" className="mesh-switch" role="switch"
                                checked={showHandles} onChange={e => setShowHandles(e.target.checked)} />
                        </label>
                        <label className="mesh-switch-row">
                            <span>Show points</span>
                            <input type="checkbox" className="mesh-switch" role="switch"
                                checked={showPoints} onChange={e => setShowPoints(e.target.checked)} />
                        </label>
                        <label className="mesh-switch-row">
                            <span>Constrain edge points</span>
                            <input type="checkbox" className="mesh-switch" role="switch"
                                checked={constrainEdge} onChange={e => setConstrainEdge(e.target.checked)} />
                        </label>
                    </section>

                    {grid.map((row, r) => (
                        <section key={r} className="mesh-section">
                            <div className="mesh-section-header">
                                <span className="mesh-section-title">Row {r + 1}</span>
                            </div>
                            <div className="mesh-point-list">
                                {row.map((pt, c) => {
                                    const isSel = sel && sel[0] === r && sel[1] === c;
                                    return (
                                        <div key={c}
                                            className={`mesh-point-row${isSel ? ' selected' : ''}`}
                                            onClick={() => setSelectedPoint([r, c])}
                                        >
                                            <div className="mesh-point-color-wrap">
                                                <div className="mesh-point-swatch" style={{ background: pt.color }} />
                                                <input type="color" className="mesh-point-color-input"
                                                    value={pt.color}
                                                    onChange={e => updateColor(r, c, e.target.value)}
                                                    onClick={e => e.stopPropagation()} />
                                            </div>
                                            <div className="mesh-coord-field">
                                                <span>X</span>
                                                <input type="number" step="0.01" min="0" max="1"
                                                    value={Math.round(pt.x * 100) / 100}
                                                    onChange={e => {
                                                        const v = Math.max(0, Math.min(1, +e.target.value));
                                                        setGrid(prev => { const n = prev.map(row => row.map(p => ({ ...p }))); n[r][c].x = v; return n; });
                                                    }}
                                                    onClick={e => e.stopPropagation()} />
                                            </div>
                                            <div className="mesh-coord-field">
                                                <span>Y</span>
                                                <input type="number" step="0.01" min="0" max="1"
                                                    value={Math.round(pt.y * 100) / 100}
                                                    onChange={e => {
                                                        const v = Math.max(0, Math.min(1, +e.target.value));
                                                        setGrid(prev => { const n = prev.map(row => row.map(p => ({ ...p }))); n[r][c].y = v; return n; });
                                                    }}
                                                    onClick={e => e.stopPropagation()} />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </section>
                    ))}
                </div>

                <div className="mesh-actions">
                    <button className="mesh-action-btn" onClick={handleCopyModifier}>
                        <span className="material-symbols-rounded" style={{ fontSize: 16 }}>content_copy</span>
                        Copy code
                    </button>
                    <button className="mesh-action-btn mesh-action-btn--primary" onClick={handleExport}>
                        <span className="material-symbols-rounded" style={{ fontSize: 16 }}>download</span>
                        Export PNG
                    </button>
                </div>
            </div>

            {showCopy && <MeshCopyModal grid={grid} onClose={() => setShowCopy(false)} />}
        </div>
    );
};

export default MeshGradientPage;
