import { useEffect, useRef } from 'react';
import type { AnimatedVectorDrawable } from '../../parser/types';
import type { RecipeKind } from '../../generator/recipes';
import { applyAnimations } from '../../engine/animator';
import { renderFrame } from '../../engine/renderer';
import { useTheme } from '../../theme/ThemeContext';

interface LoopPreviewProps {
    avd: AnimatedVectorDrawable | null;
    kind: RecipeKind;
    size: number;
    /** Render a still frame at this fraction (0–1) instead of playing. */
    still?: number;
}

const HOLD_MS = 450;

/**
 * Self-running preview that plays an animation the way it is meant to be used:
 * toggles go forward and back, loops repeat back to back, one-shots replay
 * after a pause.
 */
export default function LoopPreview({ avd, kind, size, still }: LoopPreviewProps) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const { colors } = useTheme();

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas || !avd) return;
        const dpr = window.devicePixelRatio || 1;
        canvas.width = size * dpr;
        canvas.height = size * dpr;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const draw = (t: number) => {
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            renderFrame(ctx, applyAnimations(avd, t), size, size, undefined, undefined, colors.onSurface);
        };

        const T = Math.max(1, avd.totalDuration);
        if (still !== undefined) {
            draw(T * still);
            return;
        }

        // One cycle of the timeline, in ms, mapped to an animation time.
        const cycle = kind === 'toggle' ? 2 * (T + HOLD_MS) : kind === 'loop' ? T : T + 2 * HOLD_MS;
        const timeAt = (ms: number) => {
            const c = ms % cycle;
            if (kind === 'loop') return c;
            if (kind === 'oneShot') return Math.min(T, Math.max(0, c - HOLD_MS));
            if (c < HOLD_MS) return 0;
            if (c < HOLD_MS + T) return c - HOLD_MS;
            if (c < 2 * HOLD_MS + T) return T;
            return T - (c - 2 * HOLD_MS - T);
        };

        let raf = 0;
        const start = performance.now();
        const tick = (now: number) => {
            draw(timeAt(now - start));
            raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, [avd, kind, size, still, colors.onSurface]);

    return <canvas ref={canvasRef} style={{ width: size, height: size, display: 'block' }} />;
}
