import { useCallback } from 'react';

interface PlaybackControlsProps {
    playing: boolean;
    onTogglePlay: () => void;
    onRestart: () => void;
    loop: boolean;
    onLoopToggle: () => void;
    /** Bounce / ping-pong mode toggle */
    reversed: boolean;
    onReverseToggle: () => void;
    speed: number;
    onSpeedChange: (speed: number) => void;
    currentTime: number;
    totalDuration: number;
    onSeek: (time: number) => void;
    disabled: boolean;
}

const SPEED_OPTIONS = [0.25, 0.5, 1];

export default function PlaybackControls({
    playing,
    onTogglePlay,
    onRestart,
    loop,
    onLoopToggle,
    reversed,
    onReverseToggle,
    speed,
    onSpeedChange,
    currentTime,
    totalDuration,
    onSeek,
    disabled,
}: PlaybackControlsProps) {
    const progress = totalDuration > 0 ? (currentTime / totalDuration) * 100 : 0;

    const handleSeek = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        const fraction = parseFloat(e.target.value) / 100;
        onSeek(fraction * totalDuration);
    }, [totalDuration, onSeek]);

    const formatTime = (ms: number) => {
        const s = Math.floor(ms / 1000);
        const ms_ = Math.floor(ms % 1000);
        return `${s}.${ms_.toString().padStart(3, '0')}s`;
    };

    const timelineMarks = [0, 25, 50, 75, 100];

    return (
        <div className="playback-controls">
            {/* Top row: Reverse toggle + Repeat toggle */}
            <div className="controls-top-row">
                <button
                    className={`control-btn${reversed ? ' control-btn--active' : ''}`}
                    onClick={onReverseToggle}
                    disabled={disabled}
                    title={reversed ? 'Bounce: On (→ ←)' : 'Bounce: Off'}
                    id="btn-reverse-toggle"
                >
                    <span className="material-symbols-rounded">fast_rewind</span>
                </button>
                <button
                    className={`control-btn${loop ? ' control-btn--active' : ''}`}
                    onClick={onLoopToggle}
                    disabled={disabled}
                    title={loop ? 'Repeat: On' : 'Repeat: Off'}
                >
                    <span className="material-symbols-rounded">repeat</span>
                </button>
            </div>

            {/* Bottom row: restart + play + speed selector */}
            <div className="controls-row">
                <button
                    className="control-btn"
                    onClick={onRestart}
                    disabled={disabled}
                    title="Restart"
                >
                    <span className="material-symbols-rounded">skip_previous</span>
                </button>
                <button
                    className="control-btn play-btn"
                    onClick={onTogglePlay}
                    disabled={disabled}
                    title={playing ? 'Pause' : 'Play'}
                >
                    <span className="material-symbols-rounded">{playing ? 'pause' : 'play_arrow'}</span>
                </button>

                <div className="speed-selector">
                    {SPEED_OPTIONS.map(s => (
                        <button
                            key={s}
                            className={`speed-btn ${speed === s ? 'active' : ''}`}
                            onClick={() => onSpeedChange(s)}
                            disabled={disabled}
                        >
                            {s}×
                        </button>
                    ))}
                </div>
            </div>

            {/* Timeline */}
            <div className="timeline-row">
                <span className="time-label">{formatTime(currentTime)}</span>
                <div className="timeline-track-wrap">
                    <div className="timeline-marks" aria-hidden="true">
                        {timelineMarks.map(mark => (
                            <span
                                key={mark}
                                className="timeline-mark"
                                style={{ left: `${mark}%` }}
                            />
                        ))}
                    </div>
                    <input
                        type="range"
                        min="0"
                        max="100"
                        step="0.1"
                        value={progress}
                        onChange={handleSeek}
                        className="timeline-slider"
                        disabled={disabled}
                    />
                </div>
                <span className="time-label">{formatTime(totalDuration)}</span>
            </div>
        </div>
    );
}
