import type {
    AnimatedVectorDrawable,
    VNode, VGroup, VPath, VClipPath,
    TargetAnimation, ObjectAnimatorModel,
} from '../parser/types';

// ─── ID generator ───────────────────────────────────────────────────────────

let _idCounter = 1;
function nextId(): string {
    return String(_idCounter++);
}
function resetIds() {
    _idCounter = 1;
}

// ─── Main entry ─────────────────────────────────────────────────────────────

/**
 * Convert an AnimatedVectorDrawable model (produced by parseAvdXml or
 * parseShapeShifterJson) into a ShapeShifter-compatible JSON string.
 *
 * Usage:
 *   import { parseAvdXml } from './avdParser';
 *   import { avdToShapeShifterJson } from './avdToShapeshifter';
 *
 *   const avd = parseAvdXml(xmlString);
 *   const json = avdToShapeShifterJson(avd);
 *   // → paste into ShapeShifter or save as .shapeshifter
 */
export function avdToShapeShifterJson(avd: AnimatedVectorDrawable): string {
    resetIds();

    // Build an id-map: layerName → generated id
    // ShapeShifter uses numeric-string IDs; animation blocks reference layerId.
    const nameToId = new Map<string, string>();

    const vectorLayerId = nextId();
    nameToId.set(avd.drawable.name ?? 'vector', vectorLayerId);

    const children = convertChildren(avd.drawable.children, nameToId);

    const vectorLayer = {
        id: vectorLayerId,
        name: avd.drawable.name ?? 'vector',
        type: 'vector',
        width: avd.drawable.viewportWidth,
        height: avd.drawable.viewportHeight,
        ...(avd.drawable.alpha !== undefined && avd.drawable.alpha !== 1
            ? { alpha: avd.drawable.alpha }
            : {}),
        ...(avd.drawable.canvasColor ? { canvasColor: avd.drawable.canvasColor } : {}),
        children,
    };

    const blocks = convertAnimations(avd.animations, nameToId, avd.totalDuration);

    const animId = nextId();
    const result = {
        version: 1,
        layers: {
            vectorLayer,
            hiddenLayerIds: [],
        },
        timeline: {
            animation: {
                id: animId,
                name: 'anim',
                duration: avd.totalDuration,
                blocks,
            },
        },
    };

    return JSON.stringify(result, null, 2);
}

// ─── Layer conversion ────────────────────────────────────────────────────────

function convertChildren(
    nodes: VNode[],
    nameToId: Map<string, string>,
): Record<string, unknown>[] {
    return nodes.map(n => convertNode(n, nameToId));
}

function convertNode(node: VNode, nameToId: Map<string, string>): Record<string, unknown> {
    if (node.type === 'group') return convertGroup(node, nameToId);
    if (node.type === 'path') return convertPath(node, nameToId);
    return convertClipPath(node as VClipPath, nameToId);
}

function convertGroup(g: VGroup, nameToId: Map<string, string>): Record<string, unknown> {
    const id = nextId();
    nameToId.set(g.name, id);

    const obj: Record<string, unknown> = {
        id,
        name: g.name,
        type: 'group',
        children: convertChildren(g.children, nameToId),
    };

    // Only write non-default transforms
    if (g.translateX !== 0) obj.translateX = g.translateX;
    if (g.translateY !== 0) obj.translateY = g.translateY;
    if (g.scaleX !== 1) obj.scaleX = g.scaleX;
    if (g.scaleY !== 1) obj.scaleY = g.scaleY;
    if (g.rotation !== 0) obj.rotation = g.rotation;
    if (g.pivotX !== 0) obj.pivotX = g.pivotX;
    if (g.pivotY !== 0) obj.pivotY = g.pivotY;

    return obj;
}

function convertPath(p: VPath, nameToId: Map<string, string>): Record<string, unknown> {
    const id = nextId();
    nameToId.set(p.name, id);

    const obj: Record<string, unknown> = {
        id,
        name: p.name,
        type: 'path',
        pathData: p.pathData,
    };

    if (p.fillColor) obj.fillColor = normalizeColor(p.fillColor);
    if (p.strokeColor) obj.strokeColor = normalizeColor(p.strokeColor);
    if (p.strokeWidth) obj.strokeWidth = p.strokeWidth;
    if (p.fillAlpha !== 1) obj.fillAlpha = p.fillAlpha;
    if (p.strokeAlpha !== 1) obj.strokeAlpha = p.strokeAlpha;
    if (p.strokeLineCap && p.strokeLineCap !== 'butt') obj.strokeLinecap = p.strokeLineCap;
    if (p.strokeLineJoin && p.strokeLineJoin !== 'miter') obj.strokeLinejoin = p.strokeLineJoin;
    if (p.strokeMiterLimit && p.strokeMiterLimit !== 4) obj.strokeMiterLimit = p.strokeMiterLimit;
    if (p.trimPathStart !== 0) obj.trimPathStart = p.trimPathStart;
    if (p.trimPathEnd !== 1) obj.trimPathEnd = p.trimPathEnd;
    if (p.trimPathOffset !== 0) obj.trimPathOffset = p.trimPathOffset;
    if (p.fillType && p.fillType !== 'nonZero') obj.fillType = p.fillType;

    return obj;
}

function convertClipPath(cp: VClipPath, nameToId: Map<string, string>): Record<string, unknown> {
    const id = nextId();
    nameToId.set(cp.name, id);
    return {
        id,
        name: cp.name,
        type: 'mask',
        pathData: cp.pathData,
    };
}

// ─── Animation block conversion ──────────────────────────────────────────────

function convertAnimations(
    animations: TargetAnimation[],
    nameToId: Map<string, string>,
    totalDuration: number,
): Record<string, unknown>[] {
    const blocks: Record<string, unknown>[] = [];

    for (const ta of animations) {
        const layerId = nameToId.get(ta.targetName);
        if (!layerId) {
            console.warn(`[avdToShapeshifter] No layer found for target "${ta.targetName}" — skipping`);
            continue;
        }

        for (const animator of ta.animators) {
            const converted = convertAnimator(animator, layerId, totalDuration);
            blocks.push(...converted);
        }
    }

    // Sort by startTime for readability
    blocks.sort((a, b) => (a.startTime as number) - (b.startTime as number));
    return blocks;
}

function convertAnimator(
    a: ObjectAnimatorModel,
    layerId: string,
    totalDuration: number,
): Record<string, unknown>[] {
    // If there are keyframes, expand each segment into its own block
    if (a.keyframes && a.keyframes.length >= 2) {
        return convertKeyframeBlocks(a, layerId);
    }

    const startTime = a.startOffset;
    const endTime = Math.min(a.startOffset + a.duration, totalDuration);

    const block: Record<string, unknown> = {
        id: nextId(),
        layerId,
        propertyName: a.propertyName,
        startTime,
        endTime,
        interpolator: denormalizeInterpolator(a.interpolator),
        type: valueTypeToBlockType(a.valueType),
        fromValue: parseValue(a.valueFrom, a.valueType),
        toValue: parseValue(a.valueTo, a.valueType),
    };

    return [block];
}

function convertKeyframeBlocks(
    a: ObjectAnimatorModel,
    layerId: string,
): Record<string, unknown>[] {
    const blocks: Record<string, unknown>[] = [];
    const kfs = a.keyframes!;

    for (let i = 0; i < kfs.length - 1; i++) {
        const from = kfs[i];
        const to = kfs[i + 1];

        const startTime = a.startOffset + from.fraction * a.duration;
        const endTime = a.startOffset + to.fraction * a.duration;

        // Use per-keyframe interpolator if present, else fall back to animator-level
        const interpolator = to.interpolator
            ? denormalizeInterpolator(to.interpolator)
            : denormalizeInterpolator(a.interpolator);

        blocks.push({
            id: nextId(),
            layerId,
            propertyName: a.propertyName,
            startTime: Math.round(startTime),
            endTime: Math.round(endTime),
            interpolator,
            type: valueTypeToBlockType(a.valueType),
            fromValue: parseValue(from.value, a.valueType),
            toValue: parseValue(to.value, a.valueType),
        });
    }

    return blocks;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Convert internal interpolator name back to ShapeShifter enum string.
 */
function denormalizeInterpolator(raw: string): string {
    const map: Record<string, string> = {
        'fast_out_slow_in': 'FAST_OUT_SLOW_IN',
        'fast_out_linear_in': 'FAST_OUT_LINEAR_IN',
        'linear_out_slow_in': 'LINEAR_OUT_SLOW_IN',
        'accelerate_decelerate': 'ACCELERATE_DECELERATE',
        'accelerate': 'ACCELERATE_DECELERATE',
        'decelerate': 'LINEAR_OUT_SLOW_IN',
        'linear': 'LINEAR',
        // Android resource names
        'fast_out_slow_in_interpolator': 'FAST_OUT_SLOW_IN',
        'linear_interpolator': 'LINEAR',
    };
    return map[raw.toLowerCase()] ?? 'LINEAR';
}

/**
 * Map our internal valueType to ShapeShifter block "type" field.
 */
function valueTypeToBlockType(valueType: ObjectAnimatorModel['valueType']): string {
    switch (valueType) {
        case 'pathType': return 'path';
        case 'colorType': return 'color';
        case 'intType': return 'integer';
        default: return 'number';
    }
}

/**
 * Parse a string value into the appropriate JS primitive for the given type.
 */
function parseValue(raw: string, valueType: ObjectAnimatorModel['valueType']): unknown {
    if (!raw) return 0;

    switch (valueType) {
        case 'pathType':
            return raw; // keep as string
        case 'colorType':
            return normalizeColor(raw); // keep as hex string
        case 'intType': {
            const n = parseInt(raw, 10);
            return isNaN(n) ? 0 : n;
        }
        default: {
            const n = parseFloat(raw);
            return isNaN(n) ? 0 : n;
        }
    }
}

/**
 * Convert Android #AARRGGBB to CSS/ShapeShifter #RRGGBB or #RRGGBBAA.
 * ShapeShifter stores colors as standard CSS hex strings.
 */
function normalizeColor(color: string): string {
    if (!color) return '';
    color = color.trim();
    if (!color.startsWith('#')) return color;

    // Already converted by avdParser: #RRGGBBAA (9 chars) or #RRGGBB (7 chars)
    if (color.length === 9) {
        // #RRGGBBAA — keep as-is (ShapeShifter supports this)
        return color;
    }
    return color; // #RRGGBB or other forms — pass through
}
