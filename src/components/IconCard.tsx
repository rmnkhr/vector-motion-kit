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

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Draw the static (time=0) frame as a thumbnail
        renderFrame(ctx, icon.avd.drawable, 48, 48, undefined, undefined, colors.icon);
    }, [icon, colors.icon]);

    return (
        <div
            className={`icon-card ${isSelected ? 'selected' : ''}`}
            onClick={onClick}
        >
            <canvas
                ref={canvasRef}
                width={48}
                height={48}
                className="icon-thumb"
            />
            <span className="icon-name">{icon.name}</span>
        </div>
    );
}
