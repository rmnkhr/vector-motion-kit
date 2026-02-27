import { useState, useCallback, useEffect } from 'react';
import LogoIcon from './logo.svg?react';
import type { AnimatedVectorDrawable, ColorOverrides } from './parser/types';
import { parseAvdXml } from './parser/avdParser';
import { parseShapeShifterJson } from './parser/shapeshifterParser';
import { exportAvdXml } from './export/avdExporter';
import CanvasPlayer from './components/CanvasPlayer';

import PlaybackControls from './components/PlaybackControls';
import ColorEditor from './components/ColorEditor';
import IconCard from './components/IconCard';
import ThemeToggle from './components/ThemeToggle';

export interface IconEntry {
    id: string;
    name: string;
    fileName: string;
    avd: AnimatedVectorDrawable;
}

export default function App() {
    const [icons, setIcons] = useState<IconEntry[]>([]);
    const [selectedIcon, setSelectedIcon] = useState<IconEntry | null>(null);
    const [playing, setPlaying] = useState(false);
    const [loop, setLoop] = useState(true);
    const [speed, setSpeed] = useState(1);
    const [currentTime, setCurrentTime] = useState(0);
    const [colorOverrides, setColorOverrides] = useState<ColorOverrides>(new Map());
    const [searchQuery, setSearchQuery] = useState('');
    const [panelOpen, setPanelOpen] = useState(false);
    const [activePage, setActivePage] = useState<'gallery' | 'docs'>('gallery');

    // Load built-in samples on mount
    useEffect(() => {
        const loadSamples = async () => {
            type SampleEntry = { file: string; name: string };
            let sampleFiles: SampleEntry[] = [];

            try {
                const resp = await fetch('/samples/icons.json');
                if (!resp.ok) throw new Error(`Failed to load /samples/icons.json (${resp.status})`);
                sampleFiles = await resp.json();
            } catch (e) {
                console.warn('Failed to load samples manifest, falling back to defaults:', e);
                sampleFiles = [
                    { file: '/samples/playtopause.shapeshifter', name: 'Play to Pause' },
                    { file: '/samples/animated_check.xml', name: 'Animated Check' },
                ];
            }

            const loaded: IconEntry[] = [];
            for (const sample of sampleFiles) {
                try {
                    const resp = await fetch(sample.file);
                    if (!resp.ok) continue;
                    const text = await resp.text();
                    const ext = sample.file.split('.').pop()?.toLowerCase();
                    const avd = ext === 'xml' ? parseAvdXml(text) : parseShapeShifterJson(text);
                    loaded.push({
                        id: sample.file,
                        name: sample.name,
                        fileName: sample.file.split('/').pop() || '',
                        avd,
                    });
                } catch (e) {
                    console.warn(`Failed to load sample ${sample.file}:`, e);
                }
            }
            setIcons(loaded);
        };

        loadSamples();
    }, []);



    const selectIcon = useCallback((icon: IconEntry) => {
        if (selectedIcon?.id === icon.id) {
            setPanelOpen(false);
            setSelectedIcon(null);
            setPlaying(false);
            return;
        }
        setSelectedIcon(icon);
        setCurrentTime(0);
        setPlaying(icon.avd.animations.length > 0);
        setColorOverrides(new Map());
        setPanelOpen(true);
    }, [selectedIcon]);

    const closePanel = useCallback(() => {
        setPanelOpen(false);
        setSelectedIcon(null);
        setPlaying(false);
    }, []);

    const handleTogglePlay = useCallback(() => {
        // If currently paused and animation has reached the end, reset to start
        if (!playing && selectedIcon && currentTime >= selectedIcon.avd.totalDuration) {
            setCurrentTime(0);
        }
        setPlaying(p => !p);
    }, [playing, selectedIcon, currentTime]);

    const handleRestart = useCallback(() => {
        setCurrentTime(0);
        setPlaying(true);
    }, []);

    const handleLoopToggle = useCallback(() => {
        setLoop(l => !l);
    }, []);

    const handleEnded = useCallback(() => {
        setPlaying(false);
    }, []);

    const handleSeek = useCallback((time: number) => {
        setPlaying(false);
        setCurrentTime(time);
    }, []);

    const handleTimeUpdate = useCallback((time: number) => {
        setCurrentTime(time);
    }, []);

    const handleColorChange = useCallback((
        pathName: string,
        property: 'fillColor' | 'strokeColor',
        color: string,
    ) => {
        setColorOverrides(prev => {
            const next = new Map(prev);
            const existing = next.get(pathName) || {};
            next.set(pathName, { ...existing, [property]: color });
            return next;
        });
    }, []);

    const handleExport = useCallback(() => {
        if (!selectedIcon) return;
        const xml = exportAvdXml(selectedIcon.avd, colorOverrides);
        const blob = new Blob([xml], { type: 'text/xml' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        // Use the vector drawable name (e.g. "searchtoclose") or fallback to icon name
        const animName = (selectedIcon.avd.drawable.name || selectedIcon.name)
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '_')
            .replace(/^_|_$/g, '');
        a.download = `avd_${animName}.xml`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }, [selectedIcon, colorOverrides]);

    const filteredIcons = searchQuery
        ? icons.filter(i => i.name.toLowerCase().includes(searchQuery.toLowerCase()))
        : icons;

    return (
        <div className="app">
            {/* Sidebar nav */}
            <nav className="sidebar">
                <div
                    className={`nav-item ${activePage === 'gallery' ? 'active' : ''}`}
                    onClick={() => setActivePage('gallery')}
                >
                    <span className="material-symbols-rounded">grid_view</span>
                    <span className="nav-label">icons</span>
                </div>
                <div
                    className={`nav-item ${activePage === 'docs' ? 'active' : ''}`}
                    onClick={() => setActivePage('docs')}
                >
                    <span className="material-symbols-rounded">code</span>
                    <span className="nav-label">Develop</span>
                </div>
                <div className="sidebar-spacer" />
                <ThemeToggle />
            </nav>

            {/* Main content */}
            <div className="main-content">
                {activePage === 'gallery' ? (
                    <>
                        {/* Header */}
                        <header className="header">
                            <div className="logo">
                                <span className="logo-icon">
                                    <LogoIcon className="logo-svg" />
                                </span>
                                <h1>Vector Motion Kit</h1>
                            </div>
                            <div className="search-bar">
                                <span className="material-symbols-rounded" style={{ opacity: 0.5, fontSize: 18 }}>search</span>
                                <input
                                    type="text"
                                    placeholder="Search icons..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                />
                            </div>
                        </header>

                        {/* Content area */}
                        <div className="scroll-area">
                            {/* Icon grid */}
                            <div className="grid-container">
                                {filteredIcons.map(icon => (
                                    <IconCard
                                        key={icon.id}
                                        icon={icon}
                                        isSelected={selectedIcon?.id === icon.id}
                                        onClick={() => selectIcon(icon)}
                                    />
                                ))}
                            </div>

                            {icons.length === 0 && (
                                <div className="empty-state">
                                    <p>Loading sample icons...</p>
                                </div>
                            )}
                        </div>
                    </>
                ) : (
                    <div className="docs-content">
                        <div className="docs-header">
                            <h1>Documentation</h1>
                        </div>
                        <div className="docs-body">
                            <iframe
                                src="/docs/how-to-use-avd.md"
                                title="How to use AVD"
                                style={{ width: '100%', height: '100%', border: 'none' }}
                            />
                        </div>
                    </div>
                )}
            </div>

            {/* Right details panel (slide-in) */}
            <div className={`details-panel ${panelOpen ? 'open' : ''}`}>
                <div className="panel-header">
                    <h2>{selectedIcon?.name || 'Icon'}</h2>
                    <button className="close-btn" onClick={closePanel}>
                        <span className="material-symbols-rounded" style={{ fontSize: 18 }}>close</span>
                    </button>
                </div>

                {selectedIcon && (
                    <>
                        <div className="preview-box">
                            <CanvasPlayer
                                avd={selectedIcon.avd}
                                colorOverrides={colorOverrides}
                                playing={playing}
                                loop={loop}
                                speed={speed}
                                currentTime={currentTime}
                                onTimeUpdate={handleTimeUpdate}
                                onEnded={handleEnded}
                                canvasSize={200}
                            />
                        </div>

                        <PlaybackControls
                            playing={playing}
                            onTogglePlay={handleTogglePlay}
                            onRestart={handleRestart}
                            loop={loop}
                            onLoopToggle={handleLoopToggle}
                            speed={speed}
                            onSpeedChange={setSpeed}
                            currentTime={currentTime}
                            totalDuration={selectedIcon.avd.totalDuration}
                            onSeek={handleSeek}
                            disabled={false}
                        />

                        <div className="info-grid-box">
                            <div className="info-grid">
                                <div className="info-card">
                                    <span className="info-label">Viewport</span>
                                    <span className="info-value">{selectedIcon.avd.drawable.viewportWidth}×{selectedIcon.avd.drawable.viewportHeight}</span>
                                </div>
                                <div className="info-card">
                                    <span className="info-label">Duration</span>
                                    <span className="info-value">{selectedIcon.avd.totalDuration}ms</span>
                                </div>
                            </div>
                        </div>

                        <div className="color-editor-box">
                            <ColorEditor
                                drawable={selectedIcon.avd.drawable}
                                colorOverrides={colorOverrides}
                                onColorChange={handleColorChange}
                            />
                        </div>

                        <button className="btn-export" onClick={handleExport}>
                            <span className="material-symbols-rounded" style={{ fontSize: 18 }}>download</span>
                            Export AVD XML
                        </button>
                    </>
                )}
            </div>

        </div>
    );
}
