import { useEffect, useRef } from 'react';
import type { AnimatedVectorDrawable } from '../../parser/types';
import type { Playback } from '../../generator/recipes';
import { applyAnimations } from '../../engine/animator';
import { renderFrame } from '../../engine/renderer';
import { useTheme } from '../../theme/ThemeContext';

interface LoopPreviewProps {
    avd: AnimatedVectorDrawable | null;
    playback: Playback;
    size: number;
    /** Render a still frame at this fraction (0–1) instead of playing. */
    still?: number;
}

const HOLD_MS = 450;

/**
 * Self-running preview that plays an animation the way it is meant to be used:
 * loops repeat back to back (or replay after a pause, like taps), reverse
 * toggles go forward and back, state changes play once and reset.
 */
export default function LoopPreview({ avd, playback, size, still }: LoopPreviewProps) {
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
        const { behavior, repeat } = playback;
        const forever = behavior === 'loop' && repeat === 'forever';
        const cycle = behavior === 'reverse' ? 2 * (T + HOLD_MS)
            : forever ? T
                : behavior === 'loop' ? T + 2 * HOLD_MS
                    : T + 3 * HOLD_MS;
        const timeAt = (ms: number) => {
            const c = ms % cycle;
            if (forever) return c;
            if (behavior === 'loop') return Math.min(T, Math.max(0, c - HOLD_MS));
            // state: rest on A, play to B, rest on B, then start over
            if (behavior === 'state') return c < HOLD_MS ? 0 : Math.min(T, c - HOLD_MS);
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
    }, [avd, playback.behavior, playback.repeat, size, still, colors.onSurface]);

    return <canvas ref={canvasRef} style={{ width: size, height: size, display: 'block' }} />;
}
