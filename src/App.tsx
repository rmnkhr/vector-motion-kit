import { useState, useCallback, useEffect } from 'react';
import type { AnimatedVectorDrawable, ColorOverrides } from './parser/types';
import { parseAvdXml } from './parser/avdParser';
import { parseShapeShifterJson } from './parser/shapeshifterParser';
import { exportAvdXml } from './export/avdExporter';
import CanvasPlayer from './components/CanvasPlayer';
import FileUploader from './components/FileUploader';
import PlaybackControls from './components/PlaybackControls';
import ColorEditor from './components/ColorEditor';
import IconCard from './components/IconCard';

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
    const [speed, setSpeed] = useState(1);
    const [currentTime, setCurrentTime] = useState(0);
    const [colorOverrides, setColorOverrides] = useState<ColorOverrides>(new Map());
    const [searchQuery, setSearchQuery] = useState('');
    const [panelOpen, setPanelOpen] = useState(false);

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

    const handleFileLoaded = useCallback((content: string, fileName: string, fileType: 'xml' | 'json') => {
        try {
            const avd = fileType === 'json'
                ? parseShapeShifterJson(content)
                : parseAvdXml(content);
            const newEntry: IconEntry = {
                id: `${fileName}-${Date.now()}`,
                name: fileName.replace(/\.\w+$/, '').replace(/[_-]/g, ' '),
                fileName,
                avd,
            };
            setIcons(prev => [...prev, newEntry]);
            // Auto-select newly uploaded icon
            selectIcon(newEntry);
        } catch (e) {
            console.error('Failed to parse file:', e);
            alert(`Failed to parse file: ${(e as Error).message}`);
        }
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
        setPlaying(p => !p);
    }, []);

    const handleRestart = useCallback(() => {
        setCurrentTime(0);
        setPlaying(true);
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
        a.download = selectedIcon.fileName.replace(/\.\w+$/, '') + '_modified.xml';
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
                <div className="nav-item active" title="Gallery">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M3 3h8v8H3V3zm0 10h8v8H3v-8zm10-10h8v8h-8V3zm0 10h8v8h-8v-8z" />
                    </svg>
                </div>
                <div className="nav-item" title="Upload">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M9 16h6v-6h4l-7-7-7 7h4v6zm-4 2h14v2H5v-2z" />
                    </svg>
                </div>
            </nav>

            {/* Main content */}
            <div className="main-content">
                {/* Header */}
                <header className="header">
                    <div className="logo">
                        <span className="logo-icon">▶</span>
                        <h1>Vector Motion Kit</h1>
                    </div>
                    <div className="search-bar">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" opacity="0.5">
                            <path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0016 9.5 6.5 6.5 0 109.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z" />
                        </svg>
                        <input
                            type="text"
                            placeholder="Search icons..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                </header>

                {/* Grid area */}
                <div className="scroll-area">
                    {/* Upload drop zone (always visible at top) */}
                    <FileUploader onFileLoaded={handleFileLoaded} />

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
            </div>

            {/* Right details panel (slide-in) */}
            <div className={`details-panel ${panelOpen ? 'open' : ''}`}>
                <div className="panel-header">
                    <h2>{selectedIcon?.name || 'Icon'}</h2>
                    <button className="close-btn" onClick={closePanel}>✕</button>
                </div>

                {selectedIcon && (
                    <>
                        <div className="preview-box">
                            <CanvasPlayer
                                avd={selectedIcon.avd}
                                colorOverrides={colorOverrides}
                                playing={playing}
                                speed={speed}
                                currentTime={currentTime}
                                onTimeUpdate={handleTimeUpdate}
                                canvasSize={200}
                            />
                        </div>

                        <PlaybackControls
                            playing={playing}
                            onTogglePlay={handleTogglePlay}
                            onRestart={handleRestart}
                            speed={speed}
                            onSpeedChange={setSpeed}
                            currentTime={currentTime}
                            totalDuration={selectedIcon.avd.totalDuration}
                            onSeek={handleSeek}
                            disabled={false}
                        />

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

                        <ColorEditor
                            drawable={selectedIcon.avd.drawable}
                            colorOverrides={colorOverrides}
                            onColorChange={handleColorChange}
                        />

                        <button className="btn-export" onClick={handleExport}>
                            <span>📥</span>
                            Export AVD XML
                        </button>
                    </>
                )}
            </div>
        </div>
    );
}
