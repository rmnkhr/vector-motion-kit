/**
 * Behavior helpers: detect whether an animation can loop, and build the
 * reverse animation Android needs for on/off icons (an AnimatedVectorDrawable
 * can only play forward).
 */
import type { AnimatedVectorDrawable } from '../parser/types';
import { parseShapeShifterJson } from '../parser/shapeshifterParser';
import { applyAnimations } from '../engine/animator';
import { renderFrame } from '../engine/renderer';
import type { Behavior, Playback, ShapeShifterDoc } from './recipes';

const CHECK_SIZE = 96;
/** % of ink pixels allowed to differ between the first and last frame of a loop. */
export const LOOP_DIFF_LIMIT = 3;

function frame(avd: AnimatedVectorDrawable, t: number): Uint8ClampedArray {
    const el = document.createElement('canvas');
    el.width = el.height = CHECK_SIZE;
    const c = el.getContext('2d', { willReadFrequently: true })!;
    renderFrame(c, applyAnimations(avd, t), CHECK_SIZE, CHECK_SIZE, undefined, undefined, '#000');
    return c.getImageData(0, 0, CHECK_SIZE, CHECK_SIZE).data;
}

/** % of ink pixels that differ between the first and the last frame. */
export function endpointDiff(avd: AnimatedVectorDrawable): number {
    const a = frame(avd, 0), b = frame(avd, avd.totalDuration);
    let diff = 0, ink = 0;
    for (let i = 3; i < a.length; i += 4) {
        if (a[i] > 32 || b[i] > 32) ink++;
        if (Math.abs(a[i] - b[i]) > 64) diff++;
    }
    return ink ? (100 * diff) / ink : 0;
}

export const isLoopable = (avd: AnimatedVectorDrawable) => endpointDiff(avd) <= LOOP_DIFF_LIMIT;

/** Behaviors that make sense for an animation, given whether its ends match. */
export const allowedBehaviors = (loopable: boolean): Behavior[] => (loopable ? ['loop'] : ['reverse', 'state']);

export interface BehaviorInfo {
    playback: Playback;
    loopable: boolean;
    diff: number;
}

/**
 * Classify an animation: matching first and last frames make a loop, otherwise
 * an on/off toggle (Reverse) unless the icon says it is a one-way State.
 */
export function classify(avd: AnimatedVectorDrawable, override?: Behavior): BehaviorInfo {
    const diff = avd.animations.length ? endpointDiff(avd) : 0;
    const loopable = diff <= LOOP_DIFF_LIMIT;
    const allowed = allowedBehaviors(loopable);
    const behavior = override && allowed.includes(override) ? override : allowed[0];
    return { playback: { behavior, repeat: 'forever' }, loopable, diff };
}

type AnyLayer = Record<string, unknown> & { id: string; children?: AnyLayer[] };

function findLayer(layer: AnyLayer, id: string): AnyLayer | null {
    if (layer.id === id) return layer;
    for (const c of layer.children ?? []) {
        const hit = findLayer(c, id);
        if (hit) return hit;
    }
    return null;
}

/**
 * The same animation played backwards: block times are mirrored, from/to are
 * swapped, and each animated property starts at the forward animation's end
 * value, so the drawable shows the right frame before it starts.
 * Interpolators are kept, as Android's own toggles do.
 */
export function reverseDoc(doc: ShapeShifterDoc, name: string): ShapeShifterDoc {
    const copy: ShapeShifterDoc = JSON.parse(JSON.stringify(doc));
    const T = copy.timeline.animation.duration;
    const root = copy.layers.vectorLayer as AnyLayer;

    const last = new Map<string, Record<string, unknown>>();
    for (const b of copy.timeline.animation.blocks) {
        const key = `${b.layerId}/${b.propertyName}`;
        const prev = last.get(key);
        if (!prev || (b.endTime as number) >= (prev.endTime as number)) last.set(key, b);
    }
    for (const b of last.values()) {
        const layer = findLayer(root, b.layerId as string);
        if (layer) layer[b.propertyName as string] = b.toValue;
    }

    const reversed = copy.timeline.animation.blocks.map(b => ({
        ...b,
        startTime: T - (b.endTime as number),
        endTime: T - (b.startTime as number),
        fromValue: b.toValue,
        toValue: b.fromValue,
    }));
    // Hold each property at its starting value until its first block, so the
    // first frame is right even where a static value is not read (e.g. root alpha).
    const holds: Record<string, unknown>[] = [];
    for (const b of last.values()) {
        const start = T - (b.endTime as number);
        if (start > 0) {
            holds.push({
                ...b, id: `${b.id}_hold`, startTime: 0, endTime: start,
                fromValue: b.toValue, toValue: b.toValue, interpolator: 'LINEAR',
            });
        }
    }
    copy.timeline.animation.blocks = [...holds, ...reversed];
    // Animations may target the root by name, so only rename it when nothing does.
    if (!copy.timeline.animation.blocks.some(b => b.layerId === root.id)) root.name = name;
    return copy;
}

export const docToAvd = (doc: ShapeShifterDoc) => parseShapeShifterJson(JSON.stringify(doc));
