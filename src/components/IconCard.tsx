import { useRef, useEffect, useState, useCallback } from 'react';
import type { IconEntry } from '../App';
import type { Behavior } from '../generator/recipes';

const BEHAVIOR_BADGE: Record<Behavior, { symbol: string; label: string }> = {
    loop: { symbol: 'repeat', label: 'Loop' },
    reverse: { symbol: 'swap_horiz', label: 'Reverse' },
};
import { renderFrame } from '../engine/renderer';
import { applyAnimations } from '../engine/animator';
import { useTheme } from '../theme/ThemeContext';

interface IconCardProps {
    icon: IconEntry;
    isSelected: boolean;
    onClick: () => void;
    behavior?: Behavior;
}

export default function IconCard({ icon, isSelected, onClick, behavior }: IconCardProps) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const { colors } = useTheme();
    
    // Animation state refs to avoid re-renders during playback
    const currentTimeRef = useRef(0);
    const lastTimestampRef = useRef(0);
    const directionRef = useRef<1 | -1>(1); // 1 = forward, -1 = backward
    const animFrameRef = useRef(0);
    const isAnimatingRef = useRef(false);
    const hoveredRef = useRef(false);
    const isLoop = behavior === 'loop';
    
    const [isHovered, setIsHovered] = useState(false);

    const size = 48;

    const draw = useCallback((time: number) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const dpr = window.devicePixelRatio || 1;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const animatedDrawable = icon.avd.animations.length > 0
            ? applyAnimations(icon.avd, time)
            : icon.avd.drawable;

        renderFrame(ctx, animatedDrawable, size, size, undefined, undefined, colors.onSurface);
    }, [icon, colors.onSurface]);

    const tick = useCallback((timestamp: number) => {
        if (!isAnimatingRef.current) return;

        if (lastTimestampRef.current === 0) {
            lastTimestampRef.current = timestamp;
        }

        const delta = timestamp - lastTimestampRef.current;
        lastTimestampRef.current = timestamp;

        // Advance or reverse time
        currentTimeRef.current += delta * directionRef.current;

        const duration = icon.avd.totalDuration;

        // Boundary checks
        if (directionRef.current === 1) {
            if (currentTimeRef.current >= duration) {
                if (isLoop && hoveredRef.current) {
                    // Loop icons keep repeating seamlessly while hovered
                    currentTimeRef.current %= duration;
                } else {
                    // One shot: rest on the last frame. A loop that was left
                    // mid-cycle finishes here, where its last frame equals the first.
                    currentTimeRef.current = isLoop ? 0 : duration;
                    isAnimatingRef.current = false;
                    draw(currentTimeRef.current);
                    return;
                }
            }
        } else {
            // Backward: Stop at start
            if (currentTimeRef.current <= 0) {
                currentTimeRef.current = 0;
                isAnimatingRef.current = false;
                draw(0);
                return;
            }
        }

        draw(currentTimeRef.current);
        animFrameRef.current = requestAnimationFrame(tick);
    }, [icon.avd, draw, isLoop]);

    const startAnimating = useCallback(() => {
        if (isAnimatingRef.current) return;
        isAnimatingRef.current = true;
        lastTimestampRef.current = 0;
        animFrameRef.current = requestAnimationFrame(tick);
    }, [tick]);

    const stopAnimating = useCallback(() => {
        if (animFrameRef.current) {
            cancelAnimationFrame(animFrameRef.current);
        }
        isAnimatingRef.current = false;
    }, []);

    // Initial draw & HiDPI setup
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const dpr = window.devicePixelRatio || 1;
        canvas.width = size * dpr;
        canvas.height = size * dpr;
        
        // If not currently animating, draw the current state (usually 0)
        if (!isAnimatingRef.current) {
            draw(currentTimeRef.current);
        }
    }, [icon, colors.onSurface, draw]);

    useEffect(() => {
        return () => stopAnimating();
    }, [stopAnimating]);

    const handleMouseEnter = () => {
        setIsHovered(true);
        hoveredRef.current = true;
        // A one-shot that already rests on its end plays again from the start
        if (!isLoop && !isAnimatingRef.current && currentTimeRef.current >= icon.avd.totalDuration) {
            currentTimeRef.current = 0;
        }
        if (directionRef.current !== 1) {
            directionRef.current = 1;
            lastTimestampRef.current = 0;
        }
        startAnimating();
    };

    const handleMouseLeave = () => {
        setIsHovered(false);
        hoveredRef.current = false;
        // Loops finish their current cycle; others rewind to their first frame
        if (isLoop) {
            startAnimating();
            return;
        }
        if (directionRef.current !== -1) {
            directionRef.current = -1;
            lastTimestampRef.current = 0;
        }
        // Keep animating but in reverse
        startAnimating();
    };

    return (
        <div
            className={`icon-card ${isSelected ? 'selected' : ''} ${isHovered ? 'hover' : ''}`}
            onClick={onClick}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
        >
            <canvas
                ref={canvasRef}
                width={size}
                height={size}
                style={{ width: size, height: size }}
                className="icon-thumb"
            />
            <span className="icon-name">{icon.name}</span>
            {icon.animations && (
                <span className="icon-count" title={`${icon.animations.length} animations`}>{icon.animations.length}</span>
            )}
            {behavior && (
                <span className={`icon-behavior behavior-${behavior}`}>
                    <span className="material-symbols-rounded">{BEHAVIOR_BADGE[behavior].symbol}</span>
                    {BEHAVIOR_BADGE[behavior].label}
                </span>
            )}
        </div>
    );
}
