import type { VectorDrawable, VNode, VGroup, VPath, VClipPath, ColorOverrides } from '../parser/types';
import { parsePathData } from './pathParser';

/**
 * Render the VectorDrawable onto a Canvas at its current state.
 */
export function renderFrame(
    ctx: CanvasRenderingContext2D,
    drawable: VectorDrawable,
    canvasWidth: number,
    canvasHeight: number,
    colorOverrides?: ColorOverrides,
    bgColor?: string,
    defaultFillColor?: string,
) {
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    // Draw background
    if (bgColor) {
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, canvasWidth, canvasHeight);
    }

    ctx.save();

    // Scale from viewport to canvas
    const scaleX = canvasWidth / drawable.viewportWidth;
    const scaleY = canvasHeight / drawable.viewportHeight;
    ctx.scale(scaleX, scaleY);

    // Root alpha fades the whole icon as one layer, like Android does, so
    // overlapping paths do not show through each other.
    if (drawable.alpha !== undefined && drawable.alpha < 1) {
        const layer = document.createElement('canvas');
        layer.width = ctx.canvas.width;
        layer.height = ctx.canvas.height;
        const lctx = layer.getContext('2d');
        if (lctx) {
            lctx.setTransform(ctx.getTransform());
            drawChildren(lctx, drawable.children, colorOverrides, defaultFillColor);
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.globalAlpha = Math.max(0, drawable.alpha);
            ctx.drawImage(layer, 0, 0);
            ctx.restore();
            return;
        }
        ctx.globalAlpha = drawable.alpha;
    }

    drawChildren(ctx, drawable.children, colorOverrides, defaultFillColor);

    ctx.restore();
}

function drawChildren(
    ctx: CanvasRenderingContext2D,
    children: VNode[],
    colorOverrides?: ColorOverrides,
    defaultFillColor?: string,
) {
    for (const child of children) {
        switch (child.type) {
            case 'group':
                drawGroup(ctx, child, colorOverrides, defaultFillColor);
                break;
            case 'path':
                drawPath(ctx, child, colorOverrides, defaultFillColor);
                break;
            case 'clip-path':
                applyClipPath(ctx, child);
                break;
        }
    }
}

function drawGroup(
    ctx: CanvasRenderingContext2D,
    group: VGroup,
    colorOverrides?: ColorOverrides,
    defaultFillColor?: string,
) {
    ctx.save();

    // Apply transformations (order matters: translate to pivot, rotate, scale, translate back, then translate)
    ctx.translate(group.pivotX + group.translateX, group.pivotY + group.translateY);
    ctx.rotate((group.rotation * Math.PI) / 180);
    ctx.scale(group.scaleX, group.scaleY);
    ctx.translate(-group.pivotX, -group.pivotY);

    drawChildren(ctx, group.children, colorOverrides, defaultFillColor);

    ctx.restore();
}

function drawPath(
    ctx: CanvasRenderingContext2D,
    path: VPath,
    colorOverrides?: ColorOverrides,
    defaultFillColor?: string,
) {
    if (!path.pathData) return;

    const commands = parsePathData(path.pathData);
    const path2d = new Path2D();

    for (const cmd of commands) {
        const a = cmd.args;
        switch (cmd.command) {
            case 'M':
                path2d.moveTo(a[0], a[1]);
                break;
            case 'L':
                path2d.lineTo(a[0], a[1]);
                break;
            case 'H':
                path2d.lineTo(a[0], 0); // H should really use current Y - handled via absolute conversion
                break;
            case 'V':
                path2d.lineTo(0, a[0]);
                break;
            case 'C':
                path2d.bezierCurveTo(a[0], a[1], a[2], a[3], a[4], a[5]);
                break;
            case 'S': {
                // Smooth cubic - we need to know the reflected control point
                // Since path parser converts to absolute, we approximate with bezierCurveTo
                // For simplicity, use the endpoint as control point (imperfect but functional)
                path2d.bezierCurveTo(a[0], a[1], a[0], a[1], a[2], a[3]);
                break;
            }
            case 'Q':
                path2d.quadraticCurveTo(a[0], a[1], a[2], a[3]);
                break;
            case 'T': {
                path2d.lineTo(a[0], a[1]); // Smooth quadratic approximation
                break;
            }
            case 'A':
                drawArc(path2d, a);
                break;
            case 'Z':
                path2d.closePath();
                break;
        }
    }

    // Determine colors (check overrides first, then defaultFillColor)
    let fillColor = path.fillColor;
    let strokeColor = path.strokeColor;

    if (colorOverrides && path.name) {
        const overrides = colorOverrides.get(path.name);
        if (overrides) {
            if (overrides.fillColor) fillColor = overrides.fillColor;
            if (overrides.strokeColor) strokeColor = overrides.strokeColor;
        }
    }

    // Apply default theme color if no explicit user override
    if (defaultFillColor && fillColor && !(colorOverrides?.get(path.name || '')?.fillColor)) {
        fillColor = defaultFillColor;
    }
    if (defaultFillColor && strokeColor && !(colorOverrides?.get(path.name || '')?.strokeColor)) {
        strokeColor = defaultFillColor;
    }

    // Set fill rule
    const fillRule = path.fillType === 'evenOdd' ? 'evenodd' : 'nonzero';

    // Handle trimPath
    const hasTrim = path.trimPathStart !== 0 || path.trimPathEnd !== 1;
    if (hasTrim) {
        const totalLength = measurePathLength(path.pathData);
        const visible = (path.trimPathEnd - path.trimPathStart) * totalLength;

        // Fully hidden — skip rendering entirely
        if (visible <= 0 || totalLength <= 0) return;

        const gap = totalLength - visible;
        const offset = (path.trimPathStart + path.trimPathOffset) * totalLength;

        // The dash pattern repeats. When the visible part does not wrap past the
        // path end, pad the gap by a full length so the next dash never starts
        // at the end: a zero-length dash there is drawn as a stray round cap.
        const startPos = ((offset % totalLength) + totalLength) % totalLength;
        const wraps = startPos + visible > totalLength + 1e-6;

        ctx.save();
        ctx.setLineDash([visible, wraps ? gap : gap + totalLength]);
        ctx.lineDashOffset = -startPos;
    }

    // Fill
    if (fillColor) {
        ctx.save();
        ctx.globalAlpha *= path.fillAlpha;
        ctx.fillStyle = fillColor;
        ctx.fill(path2d, fillRule);
        ctx.restore();
    }

    // Stroke
    if (strokeColor && path.strokeWidth > 0) {
        ctx.save();
        ctx.globalAlpha *= path.strokeAlpha;
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = path.strokeWidth;
        ctx.lineCap = path.strokeLineCap as CanvasLineCap;
        ctx.lineJoin = path.strokeLineJoin as CanvasLineJoin;
        ctx.miterLimit = path.strokeMiterLimit;
        ctx.stroke(path2d);
        ctx.restore();
    }

    // Restore trimPath
    if (hasTrim) {
        ctx.restore();
    }
}

function applyClipPath(ctx: CanvasRenderingContext2D, clipPath: VClipPath) {
    if (!clipPath.pathData) return;

    const commands = parsePathData(clipPath.pathData);
    const path2d = new Path2D();

    for (const cmd of commands) {
        const a = cmd.args;
        switch (cmd.command) {
            case 'M': path2d.moveTo(a[0], a[1]); break;
            case 'L': path2d.lineTo(a[0], a[1]); break;
            case 'C': path2d.bezierCurveTo(a[0], a[1], a[2], a[3], a[4], a[5]); break;
            case 'Q': path2d.quadraticCurveTo(a[0], a[1], a[2], a[3]); break;
            case 'A': drawArc(path2d, a); break;
            case 'Z': path2d.closePath(); break;
        }
    }

    ctx.clip(path2d);
}

// ─── Arc conversion (SVG arc → Canvas arc approximation) ───

function drawArc(path2d: Path2D, args: number[]) {
    // SVG arc: rx, ry, xAxisRotation, largeArcFlag, sweepFlag, x, y
    const [rx, ry, xRotation, largeArc, sweep, x, y] = args;

    if (rx === 0 || ry === 0) {
        path2d.lineTo(x, y);
        return;
    }

    // For simplicity, approximate arcs as a series of bezier curves
    // This is a common technique used by SVG renderers
    // We use the endpoint parameterization → center parameterization conversion

    // For now, just use lineTo as a fallback
    // In practice, most AVD animations don't heavily use arcs
    // A more complete implementation would convert arc to bezier curves
    path2d.lineTo(x, y);
}

// ─── Path length measurement ───

// Reuse a single SVGPathElement for measuring path length (avoids DOM churn)
const _svgPathEl = document.createElementNS('http://www.w3.org/2000/svg', 'path');

function measurePathLength(pathData: string): number {
    _svgPathEl.setAttribute('d', pathData);
    return _svgPathEl.getTotalLength();
}
