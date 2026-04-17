import { useRef, useEffect, useState, useCallback } from 'react';
import type { IconEntry } from '../App';
import { renderFrame } from '../engine/renderer';
import { applyAnimations } from '../engine/animator';
import { useTheme } from '../theme/ThemeContext';

interface IconCardProps {
    icon: IconEntry;
    isSelected: boolean;
    onClick: () => void;
}

export default function IconCard({ icon, isSelected, onClick }: IconCardProps) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const { colors } = useTheme();
    
    // Animation state refs to avoid re-renders during playback
    const currentTimeRef = useRef(0);
    const lastTimestampRef = useRef(0);
    const directionRef = useRef<1 | -1>(1); // 1 = forward, -1 = backward
    const animFrameRef = useRef(0);
    const isAnimatingRef = useRef(false);
    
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
            // Forward: Loop or stop at end
            if (currentTimeRef.current >= duration) {
                currentTimeRef.current = 0; // Loop forward while hovering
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
    }, [icon.avd, draw]);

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
        if (directionRef.current !== 1) {
            directionRef.current = 1;
            lastTimestampRef.current = 0;
        }
        startAnimating();
    };

    const handleMouseLeave = () => {
        setIsHovered(false);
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
        </div>
    );
}
