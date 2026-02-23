import { useRef, useEffect } from 'react';
import type { IconEntry } from '../App';
import { renderFrame } from '../engine/renderer';
import { useTheme } from '../theme/ThemeContext';

interface IconCardProps {
    icon: IconEntry;
    isSelected: boolean;
    onClick: () => void;
}

export default function IconCard({ icon, isSelected, onClick }: IconCardProps) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const { colors } = useTheme();

    const size = 48;

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // HiDPI: scale backing store by devicePixelRatio for crisp rendering
        const dpr = window.devicePixelRatio || 1;
        canvas.width = size * dpr;
        canvas.height = size * dpr;
        ctx.scale(dpr, dpr);

        // Draw the static (time=0) frame as a thumbnail
        renderFrame(ctx, icon.avd.drawable, size, size, undefined, undefined, colors.onSurface);
    }, [icon, colors.onSurface]);

    return (
        <div
            className={`icon-card ${isSelected ? 'selected' : ''}`}
            onClick={onClick}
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
