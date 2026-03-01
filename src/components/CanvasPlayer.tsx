import { useRef, useEffect, useCallback } from 'react';
import type { AnimatedVectorDrawable, ColorOverrides } from '../parser/types';
import { applyAnimations } from '../engine/animator';
import { renderFrame } from '../engine/renderer';
import { useTheme } from '../theme/ThemeContext';

interface CanvasPlayerProps {
    avd: AnimatedVectorDrawable | null;
    colorOverrides: ColorOverrides;
    playing: boolean;
    loop: boolean;
    speed: number;
    currentTime: number;
    onTimeUpdate: (time: number) => void;
    onEnded?: () => void;
    canvasSize?: number;
}

const LOOP_DELAY_MS = 400;

export default function CanvasPlayer({
    avd,
    colorOverrides,
    playing,
    loop,
    speed,
    currentTime,
    onTimeUpdate,
    onEnded,
    canvasSize = 320,
}: CanvasPlayerProps) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const animFrameRef = useRef<number>(0);
    const lastTimestampRef = useRef<number>(0);
    const accumulatedTimeRef = useRef<number>(0);
    const pauseUntilRef = useRef<number | null>(null);
    const { colors } = useTheme();
    const dprRef = useRef<number>(window.devicePixelRatio || 1);

    // Set up HiDPI canvas dimensions
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const dpr = window.devicePixelRatio || 1;
        dprRef.current = dpr;
        canvas.width = canvasSize * dpr;
        canvas.height = canvasSize * dpr;
    }, [canvasSize]);

    const draw = useCallback((time: number) => {
        if (!avd || !canvasRef.current) return;

        const ctx = canvasRef.current.getContext('2d');
        if (!ctx) return;

        const dpr = dprRef.current;

        // Reset transform then apply DPR scale for crisp HiDPI rendering
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        // Apply animations at the given time
        const animatedDrawable = avd.animations.length > 0
            ? applyAnimations(avd, time)
            : avd.drawable;

        renderFrame(ctx, animatedDrawable, canvasSize, canvasSize, colorOverrides, undefined, colors.onSurface);
    }, [avd, colorOverrides, canvasSize, colors.onSurface]);

    // Animation loop
    useEffect(() => {
        if (!playing || !avd) return;

        accumulatedTimeRef.current = currentTime;
        lastTimestampRef.current = 0;
        pauseUntilRef.current = null;

        const tick = (timestamp: number) => {
            if (pauseUntilRef.current !== null) {
                if (timestamp < pauseUntilRef.current) {
                    animFrameRef.current = requestAnimationFrame(tick);
                    return;
                }
                pauseUntilRef.current = null;
                lastTimestampRef.current = timestamp;
            }

            if (lastTimestampRef.current === 0) {
                lastTimestampRef.current = timestamp;
            }

            const delta = (timestamp - lastTimestampRef.current) * speed;
            lastTimestampRef.current = timestamp;
            accumulatedTimeRef.current += delta;

            const totalDuration = avd.totalDuration;

            if (totalDuration > 0 && accumulatedTimeRef.current >= totalDuration) {
                if (loop) {
                    // Hold on the last frame briefly before restarting loop.
                    accumulatedTimeRef.current = totalDuration;
                    onTimeUpdate(accumulatedTimeRef.current);
                    draw(accumulatedTimeRef.current);
                    accumulatedTimeRef.current = 0;
                    pauseUntilRef.current = timestamp + LOOP_DELAY_MS;
                    animFrameRef.current = requestAnimationFrame(tick);
                    return;
                } else {
                    // Clamp to end and stop
                    accumulatedTimeRef.current = totalDuration;
                    onTimeUpdate(accumulatedTimeRef.current);
                    draw(accumulatedTimeRef.current);
                    onEnded?.();
                    return; // Don't request next frame
                }
            }

            onTimeUpdate(accumulatedTimeRef.current);
            draw(accumulatedTimeRef.current);

            animFrameRef.current = requestAnimationFrame(tick);
        };

        animFrameRef.current = requestAnimationFrame(tick);

        return () => {
            if (animFrameRef.current) {
                cancelAnimationFrame(animFrameRef.current);
            }
        };
    }, [playing, avd, speed, loop, draw, onTimeUpdate, onEnded]);

    // Draw on non-playing state / time scrub
    useEffect(() => {
        if (!playing && avd) {
            draw(currentTime);
        }
    }, [playing, avd, currentTime, draw]);

    // Initial draw when AVD loads
    useEffect(() => {
        if (avd) {
            draw(0);
        }
    }, [avd, draw]);

    return (
        <div className="canvas-container">
            <canvas
                ref={canvasRef}
                width={canvasSize}
                height={canvasSize}
                style={{ width: canvasSize, height: canvasSize }}
                className="avd-canvas"
            />
            {!avd && (
                <div className="canvas-placeholder">
                    <span className="placeholder-icon">🎨</span>
                    <span>Upload a file to preview</span>
                </div>
            )}
        </div>
    );
}
