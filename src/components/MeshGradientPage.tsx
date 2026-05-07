import React, { useRef, useEffect, useState, useCallback, useMemo } from 'react';

// ─── Types ────────────────────────────────────────────────────────────────────

interface MeshPoint {
    x: number; // 0–1 normalized
    y: number; // 0–1 normalized
    color: string;
}
type MeshGrid = MeshPoint[][];

// ─── Helpers ─────────────────────────────────────────────────────────────────

function hexToRgb(hex: string): [number, number, number] {
    const h = hex.replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
    return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
}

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

function blerp(u: number, v: number, a: number, b: number, c: number, d: number): number {
    return (1 - v) * ((1 - u) * a + u * b) + v * ((1 - u) * c + u * d);
}

function buildDefaultGrid(rows: number, cols: number): MeshGrid {
    const palette = [
        '#E040FB', '#9C27B0', '#7C4DFF', '#536DFE',
        '#B388FF', '#7986CB', '#64B5F6', '#448AFF',
        '#80DEEA', '#4DD0E1', '#40C4FF', '#29B6F6',
    ];
    const grid: MeshGrid = [];
    for (let r = 0; r < rows; r++) {
        const row: MeshPoint[] = [];
        for (let c = 0; c < cols; c++) {
            row.push({
                x: c / (cols - 1),
                y: r / (rows - 1),
                color: palette[(r * cols + c) % palette.length],
            });
        }
        grid.push(row);
    }
    return grid;
}

// ─── Renderer ────────────────────────────────────────────────────────────────
//
// Forward UV sampling: sweep (u,v) space and paint pixels directly.
// Adaptive step count = 2.5 × longest edge in canvas-pixels → no gaps.
// Inner loop uses only additions (no per-pixel multiplications).
// showDots: draw a UV-deformed dot grid on top of the gradient.

function renderMesh(
    ctx: CanvasRenderingContext2D,
    W: number,
    H: number,
    grid: MeshGrid,
): void {
    const rows = grid.length;
    const cols = grid[0].length;
    const colors: [number, number, number][][] = grid.map(row => row.map(p => hexToRgb(p.color)));

    const imgData = ctx.createImageData(W, H);
    const data = imgData.data;

    // Pre-fill alpha
    for (let i = 3; i < data.length; i += 4) data[i] = 255;

    // ── Gradient pass ──────────────────────────────────────────────────────

    for (let r = 0; r < rows - 1; r++) {
        for (let c = 0; c < cols - 1; c++) {
            const p00 = grid[r][c],     p01 = grid[r][c + 1];
            const p10 = grid[r + 1][c], p11 = grid[r + 1][c + 1];
            const c00 = colors[r][c],     c01 = colors[r][c + 1];
            const c10 = colors[r + 1][c], c11 = colors[r + 1][c + 1];

            const edgeLen = Math.max(
                Math.hypot((p01.x - p00.x) * W, (p01.y - p00.y) * H),
                Math.hypot((p11.x - p10.x) * W, (p11.y - p10.y) * H),
                Math.hypot((p10.x - p00.x) * W, (p10.y - p00.y) * H),
                Math.hypot((p11.x - p01.x) * W, (p11.y - p01.y) * H),
            );
            const STEPS = Math.max(4, Math.ceil(edgeLen * 2.5));
            const inv = 1 / STEPS;

            for (let iu = 0; iu <= STEPS; iu++) {
                const u  = iu * inv;
                const u1 = 1 - u;

                const topX = u1 * p00.x + u * p01.x;
                const topY = u1 * p00.y + u * p01.y;
                const topR = u1 * c00[0] + u * c01[0];
                const topG = u1 * c00[1] + u * c01[1];
                const topB = u1 * c00[2] + u * c01[2];

                const botX = u1 * p10.x + u * p11.x;
                const botY = u1 * p10.y + u * p11.y;
                const botR = u1 * c10[0] + u * c11[0];
                const botG = u1 * c10[1] + u * c11[1];
                const botB = u1 * c10[2] + u * c11[2];

                const dxdv = (botX - topX) * inv;
                const dydv = (botY - topY) * inv;
                const drdv = (botR - topR) * inv;
                const dgdv = (botG - topG) * inv;
                const dbdv = (botB - topB) * inv;

                let px = topX, py = topY;
                let pr = topR, pg = topG, pb = topB;

                for (let iv = 0; iv <= STEPS; iv++) {
                    const ix = (px * W + 0.5) | 0;
                    const iy = (py * H + 0.5) | 0;
                    if (ix >= 0 && ix < W && iy >= 0 && iy < H) {
                        const idx = (iy * W + ix) << 2;
                        data[idx]     = (pr + 0.5) | 0;
                        data[idx + 1] = (pg + 0.5) | 0;
                        data[idx + 2] = (pb + 0.5) | 0;
                    }
                    px += dxdv; py += dydv;
                    pr += drdv; pg += dgdv; pb += dbdv;
                }
            }
        }
    }

    ctx.putImageData(imgData, 0, 0);
}

// ── Dot grid rendered as proper anti-aliased circles via ctx.arc() ──────────
// Dots live in UV space so they deform with the mesh automatically.

function renderDots(ctx: CanvasRenderingContext2D, W: number, H: number, grid: MeshGrid): void {
    const rows = grid.length;
    const cols = grid[0].length;
    const DOT_COLS = 13 * (cols - 1);
    const DOT_ROWS = 13 * (rows - 1);
    const PI2 = Math.PI * 2;

    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.30)';
    ctx.beginPath();

    for (let di = 0; di <= DOT_COLS; di++) {
        for (let dj = 0; dj <= DOT_ROWS; dj++) {
            const gu = di / DOT_COLS;
            const gv = dj / DOT_ROWS;

            const r = Math.min(Math.floor(gv * (rows - 1)), rows - 2);
            const c = Math.min(Math.floor(gu * (cols - 1)), cols - 2);
            const lu = Math.min(1, (gu * (cols - 1)) - c);
            const lv = Math.min(1, (gv * (rows - 1)) - r);

            const p00 = grid[r][c],     p01 = grid[r][c + 1];
            const p10 = grid[r + 1][c], p11 = grid[r + 1][c + 1];

            const sx = blerp(lu, lv, p00.x, p01.x, p10.x, p11.x) * W;
            const sy = blerp(lu, lv, p00.y, p01.y, p10.y, p11.y) * H;

            ctx.moveTo(sx + 1.5, sy);
            ctx.arc(sx, sy, 1.5, 0, PI2);
        }
    }

    ctx.fill();
    ctx.restore();
}

// ─── Component ────────────────────────────────────────────────────────────────

const HANDLE_R = 10;

const MeshGradientPage: React.FC = () => {
    const [rows, setRows] = useState(3);
    const [cols, setCols] = useState(4);
    const [grid, setGrid] = useState<MeshGrid>(() => buildDefaultGrid(3, 4));
    const [showPoints, setShowPoints] = useState(true);
    const [constrainEdge, setConstrainEdge] = useState(true);
    const [selectedPoint, setSelectedPoint] = useState<[number, number] | null>([0, 0]);
    const [dragging, setDragging] = useState<[number, number] | null>(null);

    const displayRef   = useRef<HTMLCanvasElement | null>(null);
    const containerRef = useRef<HTMLDivElement | null>(null);
    const [canvasSize, setCanvasSize] = useState({ w: 600, h: 480 });

    // Refs for direct canvas access during drag (no React re-render overhead)
    const gridRef       = useRef<MeshGrid>(grid);
    const draggingRef   = useRef<[number, number] | null>(null);
    const showPointsRef = useRef(showPoints);
    const constrainRef  = useRef(constrainEdge);
    gridRef.current      = grid;
    showPointsRef.current = showPoints;
    constrainRef.current  = constrainEdge;

    // ── Draw canvas at full resolution ────────────────────────────────────────
    const renderCanvas = useCallback((g: MeshGrid, sp: boolean) => {
        const disp = displayRef.current;
        if (!disp) return;
        const ctx = disp.getContext('2d')!;
        renderMesh(ctx, disp.width, disp.height, g);
        if (sp) renderDots(ctx, disp.width, disp.height, g);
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

    const changeGrid = useCallback((newRows: number, newCols: number) => {
        setRows(newRows);
        setCols(newCols);
        setGrid(buildDefaultGrid(newRows, newCols));
        setSelectedPoint([0, 0]);
    }, []);

    const shuffleColors = useCallback(() => {
        const baseHue = Math.random() * 360;
        const hueRange = 60 + Math.random() * 180;
        const saturation = 65 + Math.random() * 20;
        const lightness = 45 + Math.random() * 15;

        setGrid(prev => 
            prev.map(row => 
                row.map(pt => ({
                    ...pt,
                    color: hslToHex(
                        (baseHue + Math.random() * hueRange) % 360,
                        saturation + (Math.random() * 10 - 5),
                        lightness + (Math.random() * 10 - 5)
                    )
                }))
            )
        );
    }, []);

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

    const handleMouseDown = useCallback((e: React.MouseEvent, r: number, c: number) => {
        e.preventDefault();
        e.stopPropagation();
        setSelectedPoint([r, c]);
        setDragging([r, c]);
        draggingRef.current = [r, c];
    }, []);

    const handleMouseMove = useCallback((e: MouseEvent) => {
        const dr = draggingRef.current;
        if (!dr) return;
        const [r, c] = dr;
        const { nx, ny } = toNorm(e.clientX, e.clientY);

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
        // Also update React state so SVG handles follow the mouse
        setGrid(next);
    }, [toNorm, renderCanvas]);

    const handleMouseUp = useCallback(() => {
        draggingRef.current = null;
        // Sync ref back to React state — updates handles + panel
        setGrid(gridRef.current);
        setDragging(null);
    }, []);

    useEffect(() => {
        if (!dragging) return;
        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);
        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
        };
    }, [dragging, handleMouseMove, handleMouseUp]);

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

    const handleCopyCss = useCallback(() => {
        const stops = paletteColors.map((c, i) =>
            `${c} ${Math.round(i / Math.max(paletteColors.length - 1, 1) * 100)}%`
        );
        const css = `background: radial-gradient(ellipse at top left, ${stops.join(', ')});`;
        navigator.clipboard.writeText(css).catch(() => {});
    }, [paletteColors]);

    // ── Point helpers ─────────────────────────────────────────────────────────

    const ptPx = (pt: MeshPoint) => ({ x: pt.x * canvasSize.w, y: pt.y * canvasSize.h });
    const sel = selectedPoint;

    return (
        <div className="mesh-page">
            {/* Canvas area */}
            <div className="mesh-canvas-area">
                <div className="mesh-canvas-card">
                    <div className="mesh-canvas-viewport" ref={containerRef}>
                        <canvas
                            ref={displayRef}
                            className="mesh-canvas"
                            width={canvasSize.w}
                            height={canvasSize.h}
                        />
                    </div>

                    {/* SVG handle + mesh-line overlay */}
                    {showPoints && (
                        <svg
                            className="mesh-handles-svg"
                            width={canvasSize.w}
                            height={canvasSize.h}
                            style={{ cursor: dragging ? 'grabbing' : 'default' }}
                        >
                            {grid.map((row, r) => row.map((pt, c) => {
                                const { x, y } = ptPx(pt);
                                return (
                                    <React.Fragment key={`lines-${r}-${c}`}>
                                        {c < cols - 1 && <line x1={x} y1={y} x2={ptPx(grid[r][c + 1]).x} y2={ptPx(grid[r][c + 1]).y} stroke="rgba(255,255,255,0.25)" strokeWidth={1} />}
                                        {r < rows - 1 && <line x1={x} y1={y} x2={ptPx(grid[r + 1][c]).x} y2={ptPx(grid[r + 1][c]).y} stroke="rgba(255,255,255,0.25)" strokeWidth={1} />}
                                    </React.Fragment>
                                );
                            }))}

                            {grid.map((row, r) => row.map((pt, c) => {
                                const { x, y } = ptPx(pt);
                                const isSel = sel && sel[0] === r && sel[1] === c;
                                return (
                                    <g key={`handle-${r}-${c}`} onMouseDown={e => handleMouseDown(e, r, c)} style={{ cursor: 'grab' }}>
                                        <circle cx={x} cy={y} r={HANDLE_R + 5} fill="transparent" />
                                        <circle
                                            cx={x} cy={y} r={HANDLE_R}
                                            fill={isSel ? pt.color : 'transparent'}
                                            stroke="white"
                                            strokeWidth={isSel ? 2.5 : 2}
                                            style={{ filter: isSel ? `drop-shadow(0 0 6px ${pt.color})` : undefined }}
                                        />
                                    </g>
                                );
                            }))}
                        </svg>
                    )}
                </div>
            </div>

            {/* Controls panel */}
            <div className="mesh-controls">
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
                                <button className="mesh-icon-btn" title="Reset grid" onClick={() => changeGrid(rows, cols)}>
                                    <span className="material-symbols-rounded" style={{ fontSize: 18 }}>refresh</span>
                                </button>
                                <button className="mesh-icon-btn" title="Reset positions" onClick={() => {
                                    setGrid(prev => prev.map((row, r) =>
                                        row.map((pt, c) => ({ ...pt, x: c / (cols - 1), y: r / (rows - 1) }))
                                    ));
                                }}>
                                    <span className="material-symbols-rounded" style={{ fontSize: 18 }}>grid_on</span>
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
                        <label className="mesh-checkbox">
                            <input type="checkbox" checked={showPoints} onChange={e => setShowPoints(e.target.checked)} />
                            <span>Show points</span>
                        </label>
                        <label className="mesh-checkbox">
                            <input type="checkbox" checked={constrainEdge} onChange={e => setConstrainEdge(e.target.checked)} />
                            <span>Constrain edge points</span>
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
                                                        setGrid(prev => { const n = prev.map(r => r.map(p => ({ ...p }))); n[r][c].x = v; return n; });
                                                    }}
                                                    onClick={e => e.stopPropagation()} />
                                            </div>
                                            <div className="mesh-coord-field">
                                                <span>Y</span>
                                                <input type="number" step="0.01" min="0" max="1"
                                                    value={Math.round(pt.y * 100) / 100}
                                                    onChange={e => {
                                                        const v = Math.max(0, Math.min(1, +e.target.value));
                                                        setGrid(prev => { const n = prev.map(r => r.map(p => ({ ...p }))); n[r][c].y = v; return n; });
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
                    <button className="mesh-action-btn" onClick={handleCopyCss}>
                        <span className="material-symbols-rounded" style={{ fontSize: 16 }}>content_copy</span>
                        Copy CSS
                    </button>
                    <button className="mesh-action-btn mesh-action-btn--primary" onClick={handleExport}>
                        <span className="material-symbols-rounded" style={{ fontSize: 16 }}>download</span>
                        Export PNG
                    </button>
                </div>
            </div>
        </div>
    );
};

export default MeshGradientPage;
