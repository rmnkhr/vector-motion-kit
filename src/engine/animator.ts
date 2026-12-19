import type {
    AnimatedVectorDrawable, VectorDrawable, VNode, VGroup, VPath,
    ObjectAnimatorModel, TargetAnimation,
} from '../parser/types';
import { getInterpolator } from './interpolators';
import { parsePathData, serializePathData } from './pathParser';
import { parseColor } from '../parser/avdParser';

/**
 * Apply all animations at the given time (in ms) to a deep-cloned drawable.
 * Returns the mutated drawable.
 */
export function applyAnimations(
    avd: AnimatedVectorDrawable,
    timeMs: number,
): VectorDrawable {
    const drawable = deepClone(avd.drawable);

    for (const targetAnim of avd.animations) {
        applyTargetAnimation(drawable, targetAnim, timeMs);
    }

    return drawable;
}

function applyTargetAnimation(
    drawable: VectorDrawable,
    targetAnim: TargetAnimation,
    timeMs: number,
) {
    // A target can be the root <vector> itself (e.g. fading the whole icon's alpha).
    const node = targetAnim.targetName && targetAnim.targetName === drawable.name
        ? (drawable as unknown as VNode)
        : findNode(drawable.children, targetAnim.targetName);
    if (!node) return;

    // Group animators by property — multiple sequential blocks can target the same prop
    // (e.g. ShapeShifter splits one animation into [0→100ms] then [100→250ms] blocks).
    // We must pick only the LAST block that has started; otherwise a finished earlier
    // block clamps to its valueTo and overwrites the currently-active block's value.
    const byProp = new Map<string, ObjectAnimatorModel[]>();
    for (const anim of targetAnim.animators) {
        const list = byProp.get(anim.propertyName);
        if (list) list.push(anim);
        else byProp.set(anim.propertyName, [anim]);
    }

    for (const anims of byProp.values()) {
        // Sort ascending by startOffset so we can walk chronologically
        const sorted = anims.slice().sort((a, b) => a.startOffset - b.startOffset);

        // The active animator is the last one whose startOffset <= timeMs
        let active: ObjectAnimatorModel | null = null;
        for (const anim of sorted) {
            if (timeMs >= anim.startOffset) active = anim;
        }

        if (active === null) {
            // Animation hasn't started yet — hold the initial (fromValue) state of the first block
            const first = sorted[0];
            const v = interpolateValue(first.valueFrom, first.valueTo, 0, first.valueType);
            if (v !== null) applyProperty(node, first.propertyName, v);
        } else {
            const value = computeAnimatedValue(active, timeMs);
            if (value !== null) applyProperty(node, active.propertyName, value);
        }
    }
}

function findNode(children: VNode[], name: string): VNode | null {
    for (const child of children) {
        if ((child as VGroup | VPath).name === name) return child;
        if (child.type === 'group') {
            const found = findNode(child.children, name);
            if (found) return found;
        }
    }
    return null;
}

/**
 * Compute the animated value for a given ObjectAnimator at time `timeMs`.
 */
function computeAnimatedValue(
    anim: ObjectAnimatorModel,
    timeMs: number,
): string | number | null {
    const { duration, startOffset, repeatCount, repeatMode, interpolator, valueType } = anim;

    let t = timeMs - startOffset;
    if (t < 0) return null; // not started yet

    // Zero-duration block = instant "set" once startOffset is reached
    if (duration <= 0) {
        return interpolateValue(anim.valueFrom, anim.valueTo, 1, valueType);
    }

    // Handle repeat
    const iterationCount = repeatCount === -1 ? Infinity : repeatCount + 1;
    const totalDuration = duration * iterationCount;

    if (t >= totalDuration && repeatCount !== -1) {
        t = totalDuration;
    }

    let iteration = Math.floor(t / duration);
    let fraction = (t % duration) / duration;

    if (t >= totalDuration && repeatCount !== -1) {
        iteration = iterationCount - 1;
        fraction = 1;
    }

    // Reverse mode: even iterations go forward, odd go backward
    if (repeatMode === 'reverse' && iteration % 2 === 1) {
        fraction = 1 - fraction;
    }

    // Apply easing
    const easeFn = getInterpolator(interpolator);
    const easedFraction = easeFn(fraction);

    // Handle keyframes
    if (anim.keyframes && anim.keyframes.length >= 2) {
        return interpolateKeyframes(anim.keyframes, easedFraction, valueType);
    }

    // Interpolate between valueFrom and valueTo
    return interpolateValue(anim.valueFrom, anim.valueTo, easedFraction, valueType);
}

function interpolateKeyframes(
    keyframes: { fraction: number; value: string; interpolator?: string }[],
    fraction: number,
    valueType: string,
): string | number | null {
    // Find the two keyframes we're between
    let startKf = keyframes[0];
    let endKf = keyframes[keyframes.length - 1];

    for (let i = 0; i < keyframes.length - 1; i++) {
        if (fraction >= keyframes[i].fraction && fraction <= keyframes[i + 1].fraction) {
            startKf = keyframes[i];
            endKf = keyframes[i + 1];
            break;
        }
    }

    const range = endKf.fraction - startKf.fraction;
    const localFraction = range > 0 ? (fraction - startKf.fraction) / range : 1;

    // Apply segment interpolator if present
    let easedFraction = localFraction;
    if (endKf.interpolator) {
        const easeFn = getInterpolator(endKf.interpolator);
        easedFraction = easeFn(localFraction);
    }

    return interpolateValue(startKf.value, endKf.value, easedFraction, valueType);
}

function interpolateValue(
    from: string, to: string, t: number, valueType: string
): string | number | null {
    if (valueType === 'pathType') {
        return interpolatePath(from, to, t);
    }
    if (valueType === 'colorType') {
        return interpolateColor(from, to, t);
    }
    // floatType / intType
    const fromNum = parseFloat(from);
    const toNum = parseFloat(to);
    if (isNaN(fromNum) || isNaN(toNum)) return null;
    const result = fromNum + (toNum - fromNum) * t;
    return valueType === 'intType' ? Math.round(result) : result;
}

// ─── Path Morphing ───

function interpolatePath(from: string, to: string, t: number): string {
    const fromCmds = parsePathData(from);
    const toCmds = parsePathData(to);

    if (fromCmds.length !== toCmds.length) {
        // Can't morph incompatible paths; snap at 50%
        return t < 0.5 ? from : to;
    }

    const result = fromCmds.map((fc, i) => {
        const tc = toCmds[i];
        const interpolatedArgs = fc.args.map((val, j) => {
            const toVal = tc.args[j] ?? val;
            return val + (toVal - val) * t;
        });
        return { command: fc.command, args: interpolatedArgs };
    });

    return serializePathData(result);
}

// ─── Color Interpolation ───

function interpolateColor(from: string, to: string, t: number): string {
    const fc = colorToRgba(from);
    const tc = colorToRgba(to);
    if (!fc || !tc) return t < 0.5 ? from : to;

    const r = Math.round(fc.r + (tc.r - fc.r) * t);
    const g = Math.round(fc.g + (tc.g - fc.g) * t);
    const b = Math.round(fc.b + (tc.b - fc.b) * t);
    const a = Math.round(fc.a + (tc.a - fc.a) * t);

    return `#${hex(r)}${hex(g)}${hex(b)}${a < 255 ? hex(a) : ''}`;
}

function colorToRgba(color: string): { r: number; g: number; b: number; a: number } | null {
    if (!color) return null;
    // Handle Android #AARRGGBB format
    let c = color.trim();
    if (c.startsWith('#')) {
        if (c.length === 9) {
            // Could be #RRGGBBAA (already converted) or #AARRGGBB
            const r = parseInt(c.slice(1, 3), 16);
            const g = parseInt(c.slice(3, 5), 16);
            const b = parseInt(c.slice(5, 7), 16);
            const a = parseInt(c.slice(7, 9), 16);
            return { r, g, b, a };
        }
        if (c.length === 7) {
            const r = parseInt(c.slice(1, 3), 16);
            const g = parseInt(c.slice(3, 5), 16);
            const b = parseInt(c.slice(5, 7), 16);
            return { r, g, b, a: 255 };
        }
        if (c.length === 4) {
            const r = parseInt(c[1] + c[1], 16);
            const g = parseInt(c[2] + c[2], 16);
            const b = parseInt(c[3] + c[3], 16);
            return { r, g, b, a: 255 };
        }
    }
    return null;
}

function hex(n: number): string {
    return Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');
}

// ─── Apply property to node ───

function applyProperty(node: VNode, prop: string, value: string | number) {
    const obj = node as unknown as Record<string, unknown>;

    // Map Android property names to our model
    const propMap: Record<string, string> = {
        'pathData': 'pathData',
        'fillColor': 'fillColor',
        'strokeColor': 'strokeColor',
        'fillAlpha': 'fillAlpha',
        'strokeAlpha': 'strokeAlpha',
        'strokeWidth': 'strokeWidth',
        'translateX': 'translateX',
        'translateY': 'translateY',
        'rotation': 'rotation',
        'scaleX': 'scaleX',
        'scaleY': 'scaleY',
        'pivotX': 'pivotX',
        'pivotY': 'pivotY',
        'trimPathStart': 'trimPathStart',
        'trimPathEnd': 'trimPathEnd',
        'trimPathOffset': 'trimPathOffset',
    };

    const mappedProp = propMap[prop] || prop;

    if (typeof value === 'number') {
        obj[mappedProp] = value;
    } else if (typeof value === 'string') {
        if (mappedProp === 'fillColor' || mappedProp === 'strokeColor') {
            obj[mappedProp] = value.startsWith('#') ? value : parseColor(value);
        } else {
            obj[mappedProp] = value;
        }
    }
}

// ─── Deep Clone ───

function deepClone<T>(obj: T): T {
    if (typeof obj !== 'object' || obj === null) return obj;
    if (Array.isArray(obj)) return obj.map(item => deepClone(item)) as T;
    const clone = {} as Record<string, unknown>;
    for (const key of Object.keys(obj as Record<string, unknown>)) {
        clone[key] = deepClone((obj as Record<string, unknown>)[key]);
    }
    return clone as T;
}
