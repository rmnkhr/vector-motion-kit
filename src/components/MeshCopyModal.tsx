import { useEffect, useMemo } from 'react';
import CodeBlock from './CodeBlock';
import type { MeshGrid } from './meshGradientMath';

interface MeshCopyModalProps {
    grid: MeshGrid;
    onClose: () => void;
}

function toComposeColor(hex: string): string {
    const h = hex.replace('#', '');
    const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
    return `Color(0xFF${full.toUpperCase()})`;
}

// ─── Compose code generators ────────────────────────────────────────────────
//
// Output the real androidx.compose.ui.graphics.MeshGradientPainter API. NB:
// rows/columns are the number of *patches*, so a (rows × cols) grid of control
// points is (rows-1) × (cols-1) patches, with setVertex indices 0..rows-1 etc.

function buildPainterCode(grid: MeshGrid): string {
    const rows = grid.length;
    const cols = grid[0].length;
    const setVertexLines = grid
        .map((row, r) =>
            row
                .map((p, c) =>
                    `        setVertex(${r}, ${c}, Offset(${p.x.toFixed(4)}f, ${p.y.toFixed(4)}f), ${toComposeColor(p.color)})`,
                )
                .join('\n'),
        )
        .join('\n');

    return `// rows/columns are PATCH counts: a ${rows}x${cols} point grid = ${rows - 1}x${cols - 1} patches.
val meshPainter = remember {
    MeshGradientPainter(
        rows = ${rows - 1},
        columns = ${cols - 1},
        hasBicubicColor = true, // Catmull-Rom: smooth, iOS-like blend
    ) {
        // setVertex(row, column, position, color) — position is normalized 0..1
${setVertexLines}
    }
}`;
}

function buildBoxCode(): string {
    return `// The mesh gradient itself — a rounded card painted with the mesh.
Box(
    modifier = Modifier
        .fillMaxSize()
        .clip(RoundedCornerShape(28.dp))
        .paint(meshPainter)
)`;
}

function buildImportsCode(): string {
    return `import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.paint
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.MeshGradientPainter
import androidx.compose.ui.unit.dp`;
}

export default function MeshCopyModal({ grid, onClose }: MeshCopyModalProps) {
    const painterCode = useMemo(() => buildPainterCode(grid), [grid]);
    const boxCode = useMemo(() => buildBoxCode(), []);
    const importsCode = useMemo(() => buildImportsCode(), []);

    // Close on Escape.
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);

    return (
        <div className="mesh-copy-overlay" onClick={onClose}>
            <div className="mesh-copy-modal" onClick={e => e.stopPropagation()}>
                <div className="mesh-copy-header">
                    <div>
                        <h2 className="mesh-copy-title">Jetpack Compose code</h2>
                        <p className="mesh-copy-subtitle">
                            Uses <code>MeshGradientPainter</code> (Compose UI alpha). Paste each block into your screen.
                        </p>
                    </div>
                    <button className="mesh-icon-btn" title="Close" onClick={onClose}>
                        <span className="material-symbols-rounded" style={{ fontSize: 20 }}>close</span>
                    </button>
                </div>

                <div className="mesh-copy-body">
                    <section className="mesh-copy-section">
                        <span className="mesh-copy-section-label">1 · Imports</span>
                        <CodeBlock code={importsCode} />
                    </section>

                    <section className="mesh-copy-section">
                        <span className="mesh-copy-section-label">2 · Painter</span>
                        <CodeBlock code={painterCode} />
                    </section>

                    <section className="mesh-copy-section">
                        <span className="mesh-copy-section-label">3 · The mesh gradient</span>
                        <CodeBlock code={boxCode} />
                    </section>
                </div>
            </div>
        </div>
    );
}
