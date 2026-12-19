/**
 * Motion recipes: reusable animations applied to any Material Symbols glyph.
 *
 * A recipe builds a ShapeShifter document, so generated icons go through the
 * same parser, player and exporters as the bundled library.
 */
import type { Glyph, SymbolStyle } from './glyphs';

/**
 * How an animated icon is used in an app.
 *   loop    – start and end frames match; repeats forever or replays on each tap
 *   reverse – on/off: plays forward, then backward on the next tap
 *   state   – one-way change from state A to state B
 */
export type Behavior = 'loop' | 'reverse' | 'state';
export type LoopRepeat = 'forever' | 'tap';

export interface Playback {
    behavior: Behavior;
    /** Only for loop. */
    repeat: LoopRepeat;
}

export const BEHAVIORS: { value: Behavior; label: string; symbol: string; hint: string }[] = [
    { value: 'loop', label: 'Loop', symbol: 'repeat', hint: 'Start and end frames match: repeats forever or replays on each tap.' },
    { value: 'reverse', label: 'Reverse', symbol: 'swap_horiz', hint: 'On / off: plays forward, then backward on the next tap.' },
    { value: 'state', label: 'State', symbol: 'arrow_right_alt', hint: 'One-way change from state A to state B.' },
];

export const BEHAVIOR_LABEL: Record<Behavior, string> = { loop: 'Loop', reverse: 'Reverse', state: 'State' };

export function playbackLabel(p: Playback): string {
    return p.behavior === 'loop' ? (p.repeat === 'forever' ? 'Loop · forever' : 'Loop · on tap') : BEHAVIOR_LABEL[p.behavior];
}

export type ParamValue = number | string;
export type ParamValues = Record<string, ParamValue>;

export type ParamDef =
    | { key: string; label: string; type: 'range'; min: number; max: number; step: number; unit?: string; default: number }
    | { key: string; label: string; type: 'select'; options: { value: string; label: string }[]; default: string };

export interface RecipeContext {
    name: string;
    pair: 0 | 1 | 2;
    style: SymbolStyle;
    fill: boolean;
    /**
     * Slash recipe only: % of ink pixels where the composed end frame differs
     * from the real `_off` glyph (see scoreSlashMatch). Undefined until measured.
     */
    slashMatch?: number;
}

/** Above this mismatch Google drew the `_off` glyph differently, not as base + slash. */
export const SLASH_MATCH_LIMIT = 8;

export interface Recipe {
    id: string;
    name: string;
    description: string;
    /** Material Symbols name shown on the recipe card. */
    symbol: string;
    appliesTo(ctx: RecipeContext): boolean;
    params(ctx: RecipeContext): ParamDef[];
    /** Behaviors this recipe is designed for (used by the recipe filter chips). */
    supports: Behavior[];
    /** How the icon plays by default with these values. */
    defaultPlayback(values: ParamValues): Playback;
    /** Parameter overrides that make the recipe fit a behavior (e.g. a half turn for Reverse). */
    presets?: Partial<Record<Behavior, ParamValues>>;
    /** Glyph names to load, in the order build() receives them. */
    glyphs(ctx: RecipeContext): string[];
    build(ctx: RecipeContext, glyphs: Glyph[], values: ParamValues): ShapeShifterDoc;
}

// ─── ShapeShifter document helpers ───

type Layer = Record<string, unknown> & { id: string };
type Block = Record<string, unknown>;
export interface ShapeShifterDoc {
    version: 1;
    layers: { vectorLayer: Layer; hiddenLayerIds: string[] };
    timeline: { animation: { id: string; name: string; duration: number; blocks: Block[] } };
}

class DocBuilder {
    private next = 1;
    readonly blocks: Block[] = [];
    id() { return String(this.next++); }

    path(name: string, pathData: string, extra: Record<string, unknown> = {}): Layer {
        return { id: this.id(), name, type: 'path', pathData, ...extra };
    }
    mask(name: string, pathData: string): Layer {
        return { id: this.id(), name, type: 'mask', pathData };
    }
    group(name: string, children: Layer[], extra: Record<string, unknown> = {}): Layer {
        return { id: this.id(), name, type: 'group', pivotX: 12, pivotY: 12, children, ...extra };
    }
    animate(layer: Layer, propertyName: string, startTime: number, endTime: number,
        fromValue: number | string, toValue: number | string, interpolator: string) {
        this.blocks.push({
            id: this.id(), layerId: layer.id, propertyName,
            startTime: Math.round(startTime), endTime: Math.round(endTime), interpolator,
            type: propertyName === 'pathData' ? 'path' : 'number', fromValue, toValue,
        });
    }
    /** Chain of keyframe values played back to back over [0, duration]. */
    chain(layer: Layer, prop: string, values: number[], duration: number, interpolator: string) {
        const seg = duration / (values.length - 1);
        for (let k = 0; k < values.length - 1; k++) {
            this.animate(layer, prop, k * seg, (k + 1) * seg, round(values[k]), round(values[k + 1]), interpolator);
        }
    }
    doc(name: string, children: Layer[], duration: number): ShapeShifterDoc {
        return {
            version: 1,
            layers: {
                vectorLayer: { id: this.id(), name, type: 'vector', width: 24, height: 24, children },
                hiddenLayerIds: [],
            },
            timeline: { animation: { id: this.id(), name: 'anim', duration: Math.round(duration), blocks: this.blocks } },
        };
    }
}

const round = (v: number) => Math.round(v * 1000) / 1000;
const r2 = (v: number) => Math.round(v * 100) / 100;
const BLACK = '#000000';

const EASINGS = [
    { value: 'FAST_OUT_SLOW_IN', label: 'Standard (fast out, slow in)' },
    { value: 'LINEAR_OUT_SLOW_IN', label: 'Decelerate (linear out, slow in)' },
    { value: 'FAST_OUT_LINEAR_IN', label: 'Accelerate (fast out, linear in)' },
    { value: 'ACCELERATE_DECELERATE', label: 'Ease in-out' },
    { value: 'OVERSHOOT', label: 'Overshoot' },
    { value: 'LINEAR', label: 'Linear' },
];

const durationParam = (def: number, min = 100, max = 1200): ParamDef =>
    ({ key: 'duration', label: 'Duration', type: 'range', min, max, step: 10, unit: 'ms', default: def });
const easingParam = (def = 'FAST_OUT_SLOW_IN'): ParamDef =>
    ({ key: 'easing', label: 'Easing', type: 'select', options: EASINGS, default: def });

const num = (v: ParamValues, k: string) => Number(v[k]);
const str = (v: ParamValues, k: string) => String(v[k]);

// ─── Slash: A ⇄ A_off ───

/**
 * Every Material Symbols `_off` glyph draws its slash in the same diagonal
 * band (in rotated coordinates u = x − y: from −2.8 to 0, i.e. 2 units wide)
 * and cuts a 2-unit gap into the glyph beside it (u from 0 to 2.8). Only the
 * slash length differs per icon, so it is measured from the `_off` glyph.
 */
const SLASH_U = -1.4;
const GAP_U = 2.8;
const DEFAULT_S: [number, number] = [5.6, 42.4];

const fromUS = (u: number, s: number): [number, number] => [(s + u) / 2, (s - u) / 2];

/** Length of the slash along the diagonal (s = x + y), measured on the `_off` glyph. */
export function measureSlash(off: Glyph): [number, number] {
    const s = off.points
        .filter(([x, y]) => x - y > -3 && x - y < 0.2)
        .map(([x, y]) => x + y);
    if (s.length < 2) return DEFAULT_S;
    const s0 = Math.max(3.5, Math.min(...s));
    const s1 = Math.min(44.5, Math.max(...s));
    return s1 - s0 > 25 ? [s0, s1] : DEFAULT_S;
}

function polygon(points: [number, number][]): string {
    return points.map(([x, y], i) => `${i ? 'L' : 'M'} ${r2(x)} ${r2(y)}`).join(' ') + ' Z';
}

function signedArea(points: [number, number][]): number {
    let a = 0;
    for (let i = 0; i < points.length; i++) {
        const [x1, y1] = points[i], [x2, y2] = points[(i + 1) % points.length];
        a += x1 * y2 - x2 * y1;
    }
    return a;
}

const slashBase = (ctx: RecipeContext) => (ctx.pair === 2 ? ctx.name.slice(0, -4) : ctx.name);

export const slashRecipe: Recipe = {
    id: 'slash',
    name: 'Slash',
    description: 'A slash draws across the icon and cuts a gap, landing exactly on its _off glyph.',
    symbol: 'block',
    appliesTo: ctx => ctx.pair !== 0,
    params: ctx => [
        {
            key: 'mode', label: 'Animation', type: 'select', default: ctx.pair === 2 ? 'on' : 'off',
            options: [
                { value: 'off', label: `Turn off: ${slashBase(ctx)} → ${slashBase(ctx)}_off` },
                { value: 'on', label: `Turn on: ${slashBase(ctx)}_off → ${slashBase(ctx)}` },
            ],
        },
        durationParam(200, 100, 800),
        easingParam(),
        {
            key: 'corner', label: 'Slash starts at', type: 'select', default: 'tl',
            options: [{ value: 'tl', label: 'Top left' }, { value: 'br', label: 'Bottom right' }],
        },
    ],
    supports: ['reverse', 'state'],
    defaultPlayback: () => ({ behavior: 'reverse', repeat: 'tap' }),
    glyphs: ctx => [slashBase(ctx), `${slashBase(ctx)}_off`],
    build(ctx, [base, off], v) {
        const b = new DocBuilder();
        const [s0, s1] = measureSlash(off);
        const roundCaps = ctx.style === 'rounded';
        const capExt = roundCaps ? Math.SQRT2 : 0; // a round cap of radius 1 reaches √2 further along s
        const fromTL = str(v, 'corner') === 'tl';
        const [sStart, sEnd] = fromTL ? [s0, s1] : [s1, s0];
        const dir = fromTL ? 1 : -1;

        const line = `M ${fromUS(SLASH_U, sStart + dir * capExt).map(r2).join(' ')} L ${fromUS(SLASH_U, sEnd - dir * capExt).map(r2).join(' ')}`;

        // Gap beside the slash, grown from the start corner to S.
        const gapAt = (S: number): [number, number][] =>
            [fromUS(GAP_U, sStart), fromUS(0, sStart), fromUS(0, S), fromUS(GAP_U, S)];
        const square: [number, number][] = [[0, 0], [24, 0], [24, 24], [0, 24]];
        const reverse = Math.sign(signedArea(gapAt(sEnd))) === Math.sign(signedArea(square));
        const orient = (p: [number, number][]) => (reverse ? [...p].reverse() : p);
        const maskAt = (S: number) => `${polygon(square)} ${polygon(orient(gapAt(S)))}`;
        const maskOff = maskAt(sStart), maskOn = maskAt(sEnd);

        const turnOff = str(v, 'mode') === 'off';
        // The straight gap cannot reproduce the rounded cut ends Google draws, so
        // when the pair is a true slash pair the "off" state is the real _off glyph,
        // swapped in over one millisecond at the off end of the animation.
        const exact = ctx.slashMatch !== undefined && ctx.slashMatch <= SLASH_MATCH_LIMIT;

        const offGlyph = exact ? b.path('glyph_off', off.pathData, { fillColor: BLACK, fillAlpha: turnOff ? 0 : 1 }) : null;
        const slash = b.path('slash', line, {
            strokeColor: BLACK, strokeWidth: 2, strokeLinecap: roundCaps ? 'round' : 'butt',
            trimPathEnd: turnOff ? 0 : 1,
            ...(exact && !turnOff ? { strokeAlpha: 0 } : {}),
        });
        const mask = b.mask('slash_gap', turnOff ? maskOff : maskOn);
        const glyph = b.path('glyph', base.pathData, { fillColor: BLACK, ...(exact && !turnOff ? { fillAlpha: 0 } : {}) });

        const d = num(v, 'duration'), e = str(v, 'easing');
        b.animate(slash, 'trimPathEnd', 0, d, turnOff ? 0 : 1, turnOff ? 1 : 0, e);
        b.animate(mask, 'pathData', 0, d, turnOff ? maskOff : maskOn, turnOff ? maskOn : maskOff, e);
        if (offGlyph) {
            const [t0, t1] = turnOff ? [d - 1, d] : [0, 1];
            b.animate(offGlyph, 'fillAlpha', t0, t1, turnOff ? 0 : 1, turnOff ? 1 : 0, 'LINEAR');
            b.animate(glyph, 'fillAlpha', t0, t1, turnOff ? 1 : 0, turnOff ? 0 : 1, 'LINEAR');
            b.animate(slash, 'strokeAlpha', t0, t1, turnOff ? 1 : 0, turnOff ? 0 : 1, 'LINEAR');
        }
        const layers = offGlyph ? [offGlyph, slash, mask, glyph] : [slash, mask, glyph];
        return b.doc(`${base.name}_${turnOff ? 'to_off' : 'to_on'}`, layers, d);
    },
};

// ─── Transform recipes (work on any glyph) ───

function transformRecipe(
    def: Omit<Recipe, 'appliesTo' | 'glyphs' | 'build' | 'params'> & {
        params: ParamDef[];
        animate(b: DocBuilder, icon: Layer, v: ParamValues): void;
        pivotY?: (v: ParamValues) => number;
    },
): Recipe {
    return {
        ...def,
        params: () => def.params,
        appliesTo: () => true,
        glyphs: ctx => [ctx.name],
        build(_ctx, [glyph], v) {
            const b = new DocBuilder();
            const icon = b.group('icon', [b.path('glyph', glyph.pathData, { fillColor: BLACK })], {
                pivotY: def.pivotY ? def.pivotY(v) : 12,
            });
            def.animate(b, icon, v);
            return b.doc(`${glyph.name}_${def.id}`, [icon], num(v, 'duration'));
        },
    };
}

export const spinRecipe = transformRecipe({
    id: 'spin',
    name: 'Spin',
    description: 'Rotates the icon around its center. A full turn loops seamlessly.',
    symbol: 'autorenew',
    params: [
        durationParam(600, 150, 2000),
        {
            key: 'degrees', label: 'Rotation', type: 'select', default: '360',
            options: [{ value: '90', label: '90°' }, { value: '180', label: '180°' }, { value: '360', label: '360° (full turn)' }],
        },
        {
            key: 'direction', label: 'Direction', type: 'select', default: 'cw',
            options: [{ value: 'cw', label: 'Clockwise' }, { value: 'ccw', label: 'Counter-clockwise' }],
        },
        easingParam(),
    ],
    supports: ['loop', 'reverse', 'state'],
    defaultPlayback: v => (str(v, 'degrees') === '360' ? { behavior: 'loop', repeat: 'forever' } : { behavior: 'reverse', repeat: 'tap' }),
    presets: { loop: { degrees: '360' }, reverse: { degrees: '180' }, state: { degrees: '90' } },
    animate(b, icon, v) {
        const deg = num(v, 'degrees') * (str(v, 'direction') === 'cw' ? 1 : -1);
        b.animate(icon, 'rotation', 0, num(v, 'duration'), 0, deg, str(v, 'easing'));
    },
});

export const popRecipe = transformRecipe({
    id: 'pop',
    name: 'Pop',
    description: 'Squashes, overshoots and settles back. Good feedback for a tap.',
    symbol: 'bubble_chart',
    params: [
        durationParam(350, 150, 1000),
        { key: 'squash', label: 'Squash to', type: 'range', min: 0.5, max: 0.95, step: 0.01, default: 0.8 },
        { key: 'overshoot', label: 'Overshoot to', type: 'range', min: 1, max: 1.4, step: 0.01, default: 1.12 },
    ],
    supports: ['loop'],
    defaultPlayback: () => ({ behavior: 'loop', repeat: 'tap' }),
    animate(b, icon, v) {
        const d = num(v, 'duration');
        const values = [1, num(v, 'squash'), num(v, 'overshoot'), 1];
        b.chain(icon, 'scaleX', values, d, 'FAST_OUT_SLOW_IN');
        b.chain(icon, 'scaleY', values, d, 'FAST_OUT_SLOW_IN');
    },
});

export const wiggleRecipe = transformRecipe({
    id: 'wiggle',
    name: 'Wiggle',
    description: 'Swings back and forth with a decaying amplitude, like a ringing bell.',
    symbol: 'vibration',
    params: [
        durationParam(700, 200, 2000),
        { key: 'angle', label: 'Swing angle', type: 'range', min: 4, max: 40, step: 1, unit: '°', default: 16 },
        { key: 'swings', label: 'Swings', type: 'range', min: 1, max: 6, step: 1, default: 3 },
        {
            key: 'pivot', label: 'Pivot', type: 'select', default: 'center',
            options: [{ value: 'center', label: 'Center' }, { value: 'top', label: 'Top (bell)' }, { value: 'bottom', label: 'Bottom' }],
        },
    ],
    supports: ['loop'],
    defaultPlayback: () => ({ behavior: 'loop', repeat: 'tap' }),
    pivotY: v => ({ center: 12, top: 3, bottom: 21 }[str(v, 'pivot')] ?? 12),
    animate(b, icon, v) {
        const a = num(v, 'angle'), n = num(v, 'swings');
        const values = [0];
        for (let k = 0; k < n; k++) {
            const amp = a * (1 - k / n);
            values.push(amp, -amp);
        }
        values.push(0);
        b.chain(icon, 'rotation', values, num(v, 'duration'), 'ACCELERATE_DECELERATE');
    },
});

export const pulseRecipe = transformRecipe({
    id: 'pulse',
    name: 'Pulse',
    description: 'Grows and shrinks smoothly. Loops seamlessly for live or recording states.',
    symbol: 'radio_button_checked',
    params: [
        durationParam(900, 300, 2400),
        { key: 'scale', label: 'Grow to', type: 'range', min: 1.03, max: 1.4, step: 0.01, default: 1.15 },
    ],
    supports: ['loop'],
    defaultPlayback: () => ({ behavior: 'loop', repeat: 'forever' }),
    animate(b, icon, v) {
        const d = num(v, 'duration'), s = num(v, 'scale');
        b.chain(icon, 'scaleX', [1, s, 1], d, 'ACCELERATE_DECELERATE');
        b.chain(icon, 'scaleY', [1, s, 1], d, 'ACCELERATE_DECELERATE');
    },
});

export const RECIPES: Recipe[] = [slashRecipe, spinRecipe, popRecipe, wiggleRecipe, pulseRecipe];

export function defaultValues(params: ParamDef[], recipe?: Recipe, behavior?: Behavior | 'all'): ParamValues {
    const base: ParamValues = Object.fromEntries(params.map(p => [p.key, p.default]));
    const preset = recipe && behavior && behavior !== 'all' ? recipe.presets?.[behavior] : undefined;
    return { ...base, ...preset };
}
