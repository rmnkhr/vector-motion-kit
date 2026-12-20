import type {
    VectorDrawable, VNode, VGroup, VPath,
    AnimatedVectorDrawable, TargetAnimation, ObjectAnimatorModel,
} from './types';

/**
 * Parse a ShapeShifter .shapeshifter JSON file into our AnimatedVectorDrawable model.
 */
export function parseShapeShifterJson(json: string): AnimatedVectorDrawable {
    const data = JSON.parse(json);

    // ShapeShifter format:
    // { version, layers: { vectorLayer: {...}, hiddenLayerIds }, timeline: { animation: { blocks } } }
    const vectorLayer = data.layers?.vectorLayer;
    if (!vectorLayer) {
        throw new Error('No vectorLayer found in ShapeShifter JSON');
    }

    const drawable = parseVectorLayer(vectorLayer);
    const animation = data.timeline?.animation;
    const totalDuration = animation?.duration || 1000;
    const animations = animation?.blocks
        ? parseBlocks(animation.blocks, vectorLayer, totalDuration)
        : [];

    return { drawable, animations, totalDuration };
}

function parseVectorLayer(layer: Record<string, unknown>): VectorDrawable {
    return {
        name: (layer.name as string) || undefined,
        width: (layer.width as number) || 24,
        height: (layer.height as number) || 24,
        viewportWidth: (layer.width as number) || 24,
        viewportHeight: (layer.height as number) || 24,
        alpha: (layer.alpha as number) ?? 1,
        canvasColor: (layer.canvasColor as string) || undefined,
        children: parseChildren(layer.children as unknown[] || []),
    };
}

function parseChildren(children: unknown[]): VNode[] {
    const nodes: VNode[] = [];
    for (const child of children) {
        const c = child as Record<string, unknown>;
        const type = c.type as string;

        if (type === 'group') {
            nodes.push(parseGroup(c));
        } else if (type === 'path') {
            nodes.push(parsePath(c));
        } else if (type === 'mask' || type === 'clipPath') {
            nodes.push({
                type: 'clip-path' as const,
                name: (c.name as string) || (c.id as string) || '',
                pathData: (c.pathData as string) || '',
            });
        }
    }
    return nodes;
}

function parseGroup(g: Record<string, unknown>): VGroup {
    return {
        type: 'group',
        name: (g.name as string) || (g.id as string) || '',
        translateX: (g.translateX as number) || 0,
        translateY: (g.translateY as number) || 0,
        scaleX: (g.scaleX as number) ?? 1,
        scaleY: (g.scaleY as number) ?? 1,
        rotation: (g.rotation as number) || 0,
        pivotX: (g.pivotX as number) || 0,
        pivotY: (g.pivotY as number) || 0,
        children: parseChildren(g.children as unknown[] || []),
    };
}

function parsePath(p: Record<string, unknown>): VPath {
    return {
        type: 'path',
        name: (p.name as string) || (p.id as string) || '',
        pathData: (p.pathData as string) || '',
        fillColor: (p.fillColor as string) || '',
        strokeColor: (p.strokeColor as string) || '',
        strokeWidth: (p.strokeWidth as number) || 0,
        fillAlpha: (p.fillAlpha as number) ?? 1,
        strokeAlpha: (p.strokeAlpha as number) ?? 1,
        strokeLineCap: (p.strokeLinecap as string) || (p.strokeLineCap as string) || 'butt',
        strokeLineJoin: (p.strokeLinejoin as string) || (p.strokeLineJoin as string) || 'miter',
        strokeMiterLimit: (p.strokeMiterLimit as number) || 4,
        trimPathStart: (p.trimPathStart as number) || 0,
        trimPathEnd: (p.trimPathEnd as number) ?? 1,
        trimPathOffset: (p.trimPathOffset as number) || 0,
        fillType: (p.fillType as string) || 'nonZero',
    };
}

function parseBlocks(
    blocks: Record<string, unknown>[],
    vectorLayer: Record<string, unknown>,
    _totalDuration: number,
): TargetAnimation[] {
    const animByTarget = new Map<string, ObjectAnimatorModel[]>();

    for (const block of blocks) {
        const layerId = (block.layerId as string) || '';
        const propertyName = (block.propertyName as string) || '';

        // Find layer name by its ID
        const layerName = findLayerNameById(vectorLayer, layerId) || layerId;

        // Normalize interpolator name
        const rawInterpolator = (block.interpolator as string) || 'linear';
        const interpolator = normalizeInterpolator(rawInterpolator);

        const startTime = (block.startTime as number) || 0;
        const endTime = (block.endTime as number) || 0;
        const duration = endTime - startTime;

        const animator: ObjectAnimatorModel = {
            propertyName,
            valueFrom: String(block.fromValue ?? ''),
            valueTo: String(block.toValue ?? ''),
            duration,
            startOffset: startTime,
            repeatCount: 0,
            repeatMode: 'restart',
            interpolator,
            valueType: guessValueType(propertyName, block.type as string | undefined),
        };

        if (!animByTarget.has(layerName)) {
            animByTarget.set(layerName, []);
        }
        animByTarget.get(layerName)!.push(animator);
    }

    const animations: TargetAnimation[] = [];
    for (const [targetName, animators] of animByTarget) {
        animations.push({ targetName, animators });
    }
    return animations;
}

function findLayerNameById(layer: Record<string, unknown>, id: string): string | null {
    if (layer.id === id) return (layer.name as string) || id;
    const children = (layer.children || []) as Record<string, unknown>[];
    for (const child of children) {
        const found = findLayerNameById(child, id);
        if (found) return found;
    }
    return null;
}

function normalizeInterpolator(raw: string): string {
    const map: Record<string, string> = {
        'FAST_OUT_SLOW_IN': 'fast_out_slow_in',
        'FAST_OUT_LINEAR_IN': 'fast_out_linear_in',
        'LINEAR_OUT_SLOW_IN': 'linear_out_slow_in',
        'ACCELERATE_DECELERATE': 'accelerate_decelerate',
        'LINEAR': 'linear',
    };
    return map[raw] || raw.toLowerCase().replace(/ /g, '_');
}

function guessValueType(prop: string, blockType?: string): ObjectAnimatorModel['valueType'] {
    if (blockType === 'path' || prop === 'pathData') return 'pathType';
    if (blockType === 'color' || prop.toLowerCase().includes('color')) return 'colorType';
    return 'floatType';
}
