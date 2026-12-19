/**
 * Turn a recipe + glyphs + parameter values into an animated drawable, and
 * measure how well the slash recipe reproduces a pair's real `_off` glyph.
 */
import type { AnimatedVectorDrawable } from '../parser/types';
import { parseShapeShifterJson } from '../parser/shapeshifterParser';
import { applyAnimations } from '../engine/animator';
import { renderFrame } from '../engine/renderer';
import { loadGlyph, type Glyph } from './glyphs';
import { slashRecipe, defaultValues, type Recipe, type RecipeContext, type ParamValues, type ShapeShifterDoc } from './recipes';

export interface GeneratedIcon {
    doc: ShapeShifterDoc;
    avd: AnimatedVectorDrawable;
}

export function loadRecipeGlyphs(recipe: Recipe, ctx: RecipeContext): Promise<Glyph[]> {
    return Promise.all(recipe.glyphs(ctx).map(n => loadGlyph(n, { style: ctx.style, fill: ctx.fill })));
}

export function buildIcon(recipe: Recipe, ctx: RecipeContext, glyphs: Glyph[], values: ParamValues): GeneratedIcon {
    const doc = recipe.build(ctx, glyphs, values);
    return { doc, avd: parseShapeShifterJson(JSON.stringify(doc)) };
}

const SCORE_SIZE = 96;

/**
 * % of ink pixels where "base glyph + slash + gap" differs from the real
 * `_off` glyph. Low values mean Google drew the `_off` glyph as base + slash.
 */
export function scoreSlashMatch(ctx: RecipeContext, [base, off]: Glyph[]): number {
    const measureCtx = { ...ctx, slashMatch: undefined };
    const values = { ...defaultValues(slashRecipe.params(measureCtx)), mode: 'off', corner: 'tl' };
    const { avd } = buildIcon(slashRecipe, measureCtx, [base, off], values);

    const canvas = (draw: (c: CanvasRenderingContext2D) => void) => {
        const el = document.createElement('canvas');
        el.width = el.height = SCORE_SIZE;
        const c = el.getContext('2d', { willReadFrequently: true })!;
        draw(c);
        return c.getImageData(0, 0, SCORE_SIZE, SCORE_SIZE).data;
    };
    const composed = canvas(c => renderFrame(c, applyAnimations(avd, avd.totalDuration), SCORE_SIZE, SCORE_SIZE, undefined, undefined, '#000'));
    const real = canvas(c => {
        c.scale(SCORE_SIZE / 24, SCORE_SIZE / 24);
        c.fill(new Path2D(off.pathData));
    });

    let diff = 0, ink = 0;
    for (let i = 3; i < composed.length; i += 4) {
        const a = composed[i] > 127, b = real[i] > 127;
        if (a || b) ink++;
        if (a !== b) diff++;
    }
    return ink ? (100 * diff) / ink : 100;
}
