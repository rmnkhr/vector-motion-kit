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
import ThemeToggle from './components/ThemeToggle';
import SettingsPage from './components/SettingsPage';

export interface IconEntry {
    id: string;
    name: string;
    fileName: string;
    avd: AnimatedVectorDrawable;
}

type Page = 'gallery' | 'settings';

export default function App() {
    const [currentPage, setCurrentPage] = useState<Page>('gallery');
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
                <div 
                    className={`nav-item ${currentPage === 'gallery' ? 'active' : ''}`} 
                    title="Галерея"
                    onClick={() => setCurrentPage('gallery')}
                >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M3 3h8v8H3V3zm0 10h8v8H3v-8zm10-10h8v8h-8V3zm0 10h8v8h-8v-8z" />
                    </svg>
                </div>
                <div 
                    className={`nav-item ${currentPage === 'settings' ? 'active' : ''}`} 
                    title="Налаштування"
                    onClick={() => setCurrentPage('settings')}
                >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M19.14,12.94c0.04-0.3,0.06-0.61,0.06-0.94c0-0.32-0.02-0.64-0.07-0.94l2.03-1.58c0.18-0.14,0.23-0.41,0.12-0.61 l-1.92-3.32c-0.12-0.22-0.37-0.29-0.59-0.22l-2.39,0.96c-0.5-0.38-1.03-0.7-1.62-0.94L14.4,2.81c-0.04-0.24-0.24-0.41-0.48-0.41 h-3.84c-0.24,0-0.43,0.17-0.47,0.41L9.25,5.35C8.66,5.59,8.12,5.92,7.63,6.29L5.24,5.33c-0.22-0.08-0.47,0-0.59,0.22L2.74,8.87 C2.62,9.08,2.66,9.34,2.86,9.48l2.03,1.58C4.84,11.36,4.8,11.69,4.8,12s0.02,0.64,0.07,0.94l-2.03,1.58 c-0.18,0.14-0.23,0.41-0.12,0.61l1.92,3.32c0.12,0.22,0.37,0.29,0.59,0.22l2.39-0.96c0.5,0.38,1.03,0.7,1.62,0.94l0.36,2.54 c0.05,0.24,0.24,0.41,0.48,0.41h3.84c0.24,0,0.44-0.17,0.47-0.41l0.36-2.54c0.59-0.24,1.13-0.56,1.62-0.94l2.39,0.96 c0.22,0.08,0.47,0,0.59-0.22l1.92-3.32c0.12-0.22,0.07-0.47-0.12-0.61L19.14,12.94z M12,15.6c-1.98,0-3.6-1.62-3.6-3.6 s1.62-3.6,3.6-3.6s3.6,1.62,3.6,3.6S13.98,15.6,12,15.6z" />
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
                    <ThemeToggle />
                </header>

                {/* Content area */}
                <div className="scroll-area">
                    {currentPage === 'gallery' ? (
                        <>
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
                                    <p>Завантаження зразків іконок...</p>
                                </div>
                            )}
                        </>
                    ) : (
                        <SettingsPage />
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
