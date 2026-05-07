import React, { useRef, useEffect, useState, useCallback, useMemo } from 'react';

// ─── Types ────────────────────────────────────────────────────────────────────

interface MeshPoint {
    x: number; // 0–1 normalized
    y: number; // 0–1 normalized
    color: string; // hex
}

type MeshGrid = MeshPoint[][];

// ─── Helpers ─────────────────────────────────────────────────────────────────

function hexToRgb(hex: string): [number, number, number] {
    const h = hex.replace('#', '');
    const n = parseInt(h.length === 3
        ? h.split('').map(c => c + c).join('')
        : h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
    return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
}

function blerp(u: number, v: number, a: number, b: number, c: number, d: number): number {
    return (1 - v) * ((1 - u) * a + u * b) + v * ((1 - u) * c + u * d);
}

function blerpColor(
    u: number, v: number,
    c00: [number, number, number],
    c01: [number, number, number],
    c10: [number, number, number],
    c11: [number, number, number],
): [number, number, number] {
    return [
        Math.round(blerp(u, v, c00[0], c01[0], c10[0], c11[0])),
        Math.round(blerp(u, v, c00[1], c01[1], c10[1], c11[1])),
        Math.round(blerp(u, v, c00[2], c01[2], c10[2], c11[2])),
    ];
}

// Build a default grid of rows × cols with a nice purple→blue gradient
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
            const idx = (r * cols + c) % palette.length;
            row.push({
                x: c / (cols - 1),
                y: r / (rows - 1),
                color: palette[idx],
            });
        }
        grid.push(row);
    }
    return grid;
}

// ─── Renderer (runs on a worker-like offscreen approach) ──────────────────────

function renderMesh(ctx: CanvasRenderingContext2D, W: number, H: number, grid: MeshGrid): void {
    const rows = grid.length;
    const cols = grid[0].length;

    // Parse colors once
    const colors: [number, number, number][][] = grid.map(row => row.map(p => hexToRgb(p.color)));

    const imgData = ctx.createImageData(W, H);
    const data = imgData.data;

    for (let py = 0; py < H; py++) {
        const ny = py / H;
        for (let px = 0; px < W; px++) {
            const nx = px / W;

            // Initial patch guess
            const rg = Math.min(Math.floor(ny * (rows - 1)), rows - 2);
            const cg = Math.min(Math.floor(nx * (cols - 1)), cols - 2);

            let bestU = 0.5, bestV = 0.5, bestR = rg, bestC = cg;

            // Try the guessed patch and its immediate neighbours
            outer:
            for (let dr = -1; dr <= 1; dr++) {
                for (let dc = -1; dc <= 1; dc++) {
                    const r = rg + dr;
                    const c = cg + dc;
                    if (r < 0 || r >= rows - 1 || c < 0 || c >= cols - 1) continue;

                    const p00 = grid[r][c];
                    const p01 = grid[r][c + 1];
                    const p10 = grid[r + 1][c];
                    const p11 = grid[r + 1][c + 1];

                    // Newton's method to invert the bilinear map
                    let u = (nx - p00.x) / Math.max(Math.abs(p01.x - p00.x), 1e-6);
                    let v = (ny - p00.y) / Math.max(Math.abs(p10.y - p00.y), 1e-6);
                    u = Math.max(0, Math.min(1, u));
                    v = Math.max(0, Math.min(1, v));

                    for (let iter = 0; iter < 8; iter++) {
                        const fx = blerp(u, v, p00.x, p01.x, p10.x, p11.x) - nx;
                        const fy = blerp(u, v, p00.y, p01.y, p10.y, p11.y) - ny;
                        if (Math.abs(fx) < 1e-7 && Math.abs(fy) < 1e-7) break;

                        const dxdu = (1 - v) * (p01.x - p00.x) + v * (p11.x - p10.x);
                        const dxdv = (1 - u) * (p10.x - p00.x) + u * (p11.x - p01.x);
                        const dydu = (1 - v) * (p01.y - p00.y) + v * (p11.y - p10.y);
                        const dydv = (1 - u) * (p10.y - p00.y) + u * (p11.y - p01.y);

                        const det = dxdu * dydv - dxdv * dydu;
                        if (Math.abs(det) < 1e-10) break;

                        u -= (fx * dydv - fy * dxdv) / det;
                        v -= (dxdu * fy - dydu * fx) / det;
                    }

                    if (u >= -0.01 && u <= 1.01 && v >= -0.01 && v <= 1.01) {
                        bestU = Math.max(0, Math.min(1, u));
                        bestV = Math.max(0, Math.min(1, v));
                        bestR = r;
                        bestC = c;
                        break outer;
                    }
                }
            }

            const rgb = blerpColor(
                bestU, bestV,
                colors[bestR][bestC],
                colors[bestR][bestC + 1],
                colors[bestR + 1][bestC],
                colors[bestR + 1][bestC + 1],
            );

            const idx = (py * W + px) * 4;
            data[idx] = rgb[0];
            data[idx + 1] = rgb[1];
            data[idx + 2] = rgb[2];
            data[idx + 3] = 255;
        }
    }

    ctx.putImageData(imgData, 0, 0);
}

// ─── Component ────────────────────────────────────────────────────────────────

const RENDER_SIZE = 256; // offscreen render resolution
const HANDLE_R = 10;    // handle radius in display px

const MeshGradientPage: React.FC = () => {
    const [rows, setRows] = useState(3);
    const [cols, setCols] = useState(4);
    const [grid, setGrid] = useState<MeshGrid>(() => buildDefaultGrid(3, 4));
    const [showPoints, setShowPoints] = useState(true);
    const [constrainEdge, setConstrainEdge] = useState(true);
    const [selectedPoint, setSelectedPoint] = useState<[number, number] | null>([0, 0]);
    const [dragging, setDragging] = useState<[number, number] | null>(null);
    const [colorPickerOpen, setColorPickerOpen] = useState(false);

    const offscreenRef = useRef<HTMLCanvasElement | null>(null);
    const displayRef = useRef<HTMLCanvasElement | null>(null);
    const containerRef = useRef<HTMLDivElement | null>(null);
    const [canvasSize, setCanvasSize] = useState({ w: 600, h: 480 });

    // Measure container for responsive canvas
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

    // Rebuild grid when rows/cols change
    const changeGrid = useCallback((newRows: number, newCols: number) => {
        setRows(newRows);
        setCols(newCols);
        setGrid(buildDefaultGrid(newRows, newCols));
        setSelectedPoint([0, 0]);
    }, []);

    // Render to offscreen, then scale to display canvas
    useEffect(() => {
        let off = offscreenRef.current;
        if (!off) {
            off = document.createElement('canvas');
            offscreenRef.current = off;
        }
        off.width = RENDER_SIZE;
        off.height = RENDER_SIZE;
        const offCtx = off.getContext('2d')!;
        renderMesh(offCtx, RENDER_SIZE, RENDER_SIZE, grid);

        const disp = displayRef.current;
        if (!disp) return;
        const dispCtx = disp.getContext('2d')!;
        dispCtx.clearRect(0, 0, disp.width, disp.height);
        dispCtx.imageSmoothingEnabled = true;
        dispCtx.imageSmoothingQuality = 'high';
        dispCtx.drawImage(off, 0, 0, disp.width, disp.height);
    }, [grid, canvasSize]);

    // ── Drag handling ─────────────────────────────────────────────────────────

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
        setColorPickerOpen(false);
    }, []);

    const handleMouseMove = useCallback((e: MouseEvent) => {
        if (!dragging) return;
        const [r, c] = dragging;
        const { nx, ny } = toNorm(e.clientX, e.clientY);

        setGrid(prev => {
            const next = prev.map(row => row.map(p => ({ ...p })));
            const pt = next[r][c];

            if (constrainEdge) {
                const isTop = r === 0;
                const isBot = r === prev.length - 1;
                const isLeft = c === 0;
                const isRight = c === prev[0].length - 1;

                pt.x = (isLeft || isRight) ? pt.x : nx;
                pt.y = (isTop || isBot) ? pt.y : ny;
            } else {
                pt.x = nx;
                pt.y = ny;
            }
            return next;
        });
    }, [dragging, constrainEdge, toNorm]);

    const handleMouseUp = useCallback(() => {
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

    // ── Color helpers ─────────────────────────────────────────────────────────

    const updateColor = useCallback((r: number, c: number, color: string) => {
        setGrid(prev => {
            const next = prev.map(row => row.map(p => ({ ...p })));
            next[r][c].color = color;
            return next;
        });
    }, []);

    // Unique palette colors
    const paletteColors = useMemo(() => {
        const seen = new Set<string>();
        const out: string[] = [];
        for (const row of grid) {
            for (const pt of row) {
                if (!seen.has(pt.color)) { seen.add(pt.color); out.push(pt.color); }
            }
        }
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

    // ── Copy CSS (approximate with radial gradients) ──────────────────────────

    const handleCopyCss = useCallback(() => {
        // Simple radial gradient approximation
        const stops = paletteColors.map((c, i) => {
            const t = i / Math.max(paletteColors.length - 1, 1);
            return `${c} ${Math.round(t * 100)}%`;
        });
        const css = `background: radial-gradient(ellipse at top left, ${stops.join(', ')});`;
        navigator.clipboard.writeText(css).catch(() => { });
    }, [paletteColors]);

    // ── Point position in display px ─────────────────────────────────────────

    const ptPx = (pt: MeshPoint) => ({
        x: pt.x * canvasSize.w,
        y: pt.y * canvasSize.h,
    });

    const sel = selectedPoint;
    const selPt = sel ? grid[sel[0]]?.[sel[1]] : null;

    return (
        <div className="mesh-page">
            {/* Left: canvas + overlay */}
            <div className="mesh-canvas-wrap" ref={containerRef}>
                <canvas
                    ref={displayRef}
                    className="mesh-canvas"
                    width={canvasSize.w}
                    height={canvasSize.h}
                />

                {/* Dot grid overlay */}
                <div className="mesh-dot-grid" />

                {/* Control point handles */}
                {showPoints && (
                    <svg
                        className="mesh-handles-svg"
                        width={canvasSize.w}
                        height={canvasSize.h}
                        style={{ position: 'absolute', top: 0, left: 0, cursor: dragging ? 'grabbing' : 'default' }}
                    >
                        {/* Mesh lines */}
                        {grid.map((row, r) =>
                            row.map((pt, c) => {
                                const { x, y } = ptPx(pt);
                                const els: React.ReactNode[] = [];
                                if (c < cols - 1) {
                                    const { x: nx, y: ny } = ptPx(grid[r][c + 1]);
                                    els.push(<line key={`h-${r}-${c}`} x1={x} y1={y} x2={nx} y2={ny} stroke="rgba(255,255,255,0.25)" strokeWidth={1} />);
                                }
                                if (r < rows - 1) {
                                    const { x: nx, y: ny } = ptPx(grid[r + 1][c]);
                                    els.push(<line key={`v-${r}-${c}`} x1={x} y1={y} x2={nx} y2={ny} stroke="rgba(255,255,255,0.25)" strokeWidth={1} />);
                                }
                                return els;
                            })
                        )}

                        {/* Handles */}
                        {grid.map((row, r) =>
                            row.map((pt, c) => {
                                const { x, y } = ptPx(pt);
                                const isSel = sel && sel[0] === r && sel[1] === c;
                                return (
                                    <g key={`h-${r}-${c}`}
                                        onMouseDown={e => handleMouseDown(e, r, c)}
                                        style={{ cursor: 'grab' }}
                                    >
                                        <circle cx={x} cy={y} r={HANDLE_R + 4} fill="transparent" />
                                        <circle
                                            cx={x} cy={y} r={HANDLE_R}
                                            fill={isSel ? pt.color : 'transparent'}
                                            stroke="white"
                                            strokeWidth={isSel ? 2.5 : 2}
                                            style={{ filter: isSel ? `drop-shadow(0 0 6px ${pt.color})` : undefined }}
                                        />
                                    </g>
                                );
                            })
                        )}
                    </svg>
                )}
            </div>

            {/* Right: controls panel */}
            <div className="mesh-controls">
                <div className="mesh-controls-scroll">

                    {/* Colors */}
                    <section className="mesh-section">
                        <div className="mesh-section-header">
                            <span className="mesh-section-title">Colors</span>
                            <button className="mesh-icon-btn" title="Add color" onClick={() => {
                                if (sel) updateColor(sel[0], sel[1], rgbToHex(
                                    Math.floor(Math.random() * 255),
                                    Math.floor(Math.random() * 255),
                                    Math.floor(Math.random() * 255),
                                ));
                            }}>
                                <span className="material-symbols-rounded" style={{ fontSize: 18 }}>add</span>
                            </button>
                        </div>
                        <div className="mesh-palette-row">
                            {paletteColors.map((color, i) => (
                                <button
                                    key={i}
                                    className="mesh-palette-swatch"
                                    style={{ background: color }}
                                    title={color}
                                    onClick={() => {
                                        if (sel) updateColor(sel[0], sel[1], color);
                                    }}
                                />
                            ))}
                        </div>
                    </section>

                    {/* Points */}
                    <section className="mesh-section">
                        <div className="mesh-section-header">
                            <span className="mesh-section-title">Points</span>
                            <div style={{ display: 'flex', gap: 6 }}>
                                <button className="mesh-icon-btn" title="Reset grid" onClick={() => changeGrid(rows, cols)}>
                                    <span className="material-symbols-rounded" style={{ fontSize: 18 }}>refresh</span>
                                </button>
                                <button className="mesh-icon-btn" title="Reset positions">
                                    <span className="material-symbols-rounded" style={{ fontSize: 18 }}>grid_on</span>
                                </button>
                            </div>
                        </div>

                        <div className="mesh-grid-inputs">
                            <label className="mesh-grid-field">
                                <span>Rows</span>
                                <input
                                    type="number"
                                    min={2} max={8}
                                    value={rows}
                                    onChange={e => {
                                        const v = Math.max(2, Math.min(8, +e.target.value));
                                        changeGrid(v, cols);
                                    }}
                                />
                            </label>
                            <label className="mesh-grid-field">
                                <span>Cols</span>
                                <input
                                    type="number"
                                    min={2} max={8}
                                    value={cols}
                                    onChange={e => {
                                        const v = Math.max(2, Math.min(8, +e.target.value));
                                        changeGrid(rows, v);
                                    }}
                                />
                            </label>
                        </div>

                        <label className="mesh-checkbox">
                            <input
                                type="checkbox"
                                checked={showPoints}
                                onChange={e => setShowPoints(e.target.checked)}
                            />
                            <span>Show points</span>
                        </label>
                        <label className="mesh-checkbox">
                            <input
                                type="checkbox"
                                checked={constrainEdge}
                                onChange={e => setConstrainEdge(e.target.checked)}
                            />
                            <span>Constrain edge points</span>
                        </label>
                    </section>

                    {/* Per-row point listings */}
                    {grid.map((row, r) => (
                        <section key={r} className="mesh-section">
                            <div className="mesh-section-header">
                                <span className="mesh-section-title">Row {r + 1}</span>
                            </div>
                            <div className="mesh-point-list">
                                {row.map((pt, c) => {
                                    const isSel = sel && sel[0] === r && sel[1] === c;
                                    return (
                                        <div
                                            key={c}
                                            className={`mesh-point-row${isSel ? ' selected' : ''}`}
                                            onClick={() => setSelectedPoint([r, c])}
                                        >
                                            <div className="mesh-point-color-wrap">
                                                <div className="mesh-point-swatch" style={{ background: pt.color }} />
                                                <input
                                                    type="color"
                                                    className="mesh-point-color-input"
                                                    value={pt.color}
                                                    onChange={e => updateColor(r, c, e.target.value)}
                                                    onClick={e => e.stopPropagation()}
                                                />
                                            </div>
                                            <div className="mesh-coord-field">
                                                <span>X</span>
                                                <input
                                                    type="number"
                                                    step="0.01" min="0" max="1"
                                                    value={Math.round(pt.x * 100) / 100}
                                                    onChange={e => {
                                                        const v = Math.max(0, Math.min(1, +e.target.value));
                                                        setGrid(prev => {
                                                            const next = prev.map(row => row.map(p => ({ ...p })));
                                                            next[r][c].x = v;
                                                            return next;
                                                        });
                                                    }}
                                                    onClick={e => e.stopPropagation()}
                                                />
                                            </div>
                                            <div className="mesh-coord-field">
                                                <span>Y</span>
                                                <input
                                                    type="number"
                                                    step="0.01" min="0" max="1"
                                                    value={Math.round(pt.y * 100) / 100}
                                                    onChange={e => {
                                                        const v = Math.max(0, Math.min(1, +e.target.value));
                                                        setGrid(prev => {
                                                            const next = prev.map(row => row.map(p => ({ ...p })));
                                                            next[r][c].y = v;
                                                            return next;
                                                        });
                                                    }}
                                                    onClick={e => e.stopPropagation()}
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </section>
                    ))}
                </div>

                {/* Bottom actions */}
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
