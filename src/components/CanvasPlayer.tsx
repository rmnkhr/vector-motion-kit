import { useRef, useEffect, useCallback } from 'react';
import type { AnimatedVectorDrawable, ColorOverrides } from '../parser/types';
import { applyAnimations } from '../engine/animator';
import { renderFrame } from '../engine/renderer';
import { useTheme } from '../theme/ThemeContext';

interface CanvasPlayerProps {
    avd: AnimatedVectorDrawable | null;
    colorOverrides: ColorOverrides;
    playing: boolean;
    /** Bounce / ping-pong mode: → then ← (then → again if loop is on) */
    reversed?: boolean;
    loop: boolean;
    speed: number;
    currentTime: number;
    onTimeUpdate: (time: number) => void;
    onEnded?: () => void;
    canvasSize?: number;
    /** Loop without the pause between cycles (for animations whose ends match). */
    seamless?: boolean;
}

const LOOP_DELAY_MS = 400;

export default function CanvasPlayer({
    avd,
    colorOverrides,
    playing,
    reversed = false,
    loop,
    speed,
    currentTime,
    onTimeUpdate,
    onEnded,
    canvasSize = 320,
    seamless = false,
}: CanvasPlayerProps) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const animFrameRef = useRef<number>(0);
    const lastTimestampRef = useRef<number>(0);
    const accumulatedTimeRef = useRef<number>(0);
    const pauseUntilRef = useRef<number | null>(null);
    /** Internal playback direction: +1 = forward, -1 = backward */
    const directionRef = useRef<1 | -1>(1);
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

        // Always start forward when playback begins
        directionRef.current = 1;
        accumulatedTimeRef.current = currentTime;
        lastTimestampRef.current = 0;
        pauseUntilRef.current = null;

        const tick = (timestamp: number) => {
            // ── Pause guard (used for loop/bounce hold) ──────────────────────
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

            // Advance time in current direction
            accumulatedTimeRef.current += delta * directionRef.current;

            const totalDuration = avd.totalDuration;

            // ── Seamless loop: wrap around with no pause ─────────────────────
            if (seamless && loop && !reversed && directionRef.current === 1 && totalDuration > 0
                && accumulatedTimeRef.current >= totalDuration) {
                accumulatedTimeRef.current %= totalDuration;
                onTimeUpdate(accumulatedTimeRef.current);
                draw(accumulatedTimeRef.current);
                animFrameRef.current = requestAnimationFrame(tick);
                return;
            }

            // ── Reached the END (going forward) ─────────────────────────────
            if (directionRef.current === 1 && totalDuration > 0 && accumulatedTimeRef.current >= totalDuration) {
                accumulatedTimeRef.current = totalDuration;
                onTimeUpdate(totalDuration);
                draw(totalDuration);

                if (reversed) {
                    // Bounce: switch to reverse direction
                    directionRef.current = -1;
                    pauseUntilRef.current = timestamp + LOOP_DELAY_MS;
                    animFrameRef.current = requestAnimationFrame(tick);
                } else if (loop) {
                    // Regular loop: jump back to start
                    accumulatedTimeRef.current = 0;
                    pauseUntilRef.current = timestamp + LOOP_DELAY_MS;
                    animFrameRef.current = requestAnimationFrame(tick);
                } else {
                    onEnded?.();
                }
                return;
            }

            // ── Reached the START (going backward in bounce mode) ────────────
            if (directionRef.current === -1 && accumulatedTimeRef.current <= 0) {
                accumulatedTimeRef.current = 0;
                onTimeUpdate(0);
                draw(0);

                if (loop) {
                    // Continue bouncing: switch back to forward
                    directionRef.current = 1;
                    pauseUntilRef.current = timestamp + LOOP_DELAY_MS;
                    animFrameRef.current = requestAnimationFrame(tick);
                } else {
                    // No loop: stop at the beginning
                    onEnded?.();
                }
                return;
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
    }, [playing, reversed, avd, speed, loop, seamless, draw, onTimeUpdate, onEnded]);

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
