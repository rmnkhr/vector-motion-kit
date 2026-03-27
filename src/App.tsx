import { useState, useCallback, useEffect } from 'react';
import LogoIcon from './logo.svg?react';
import type { AnimatedVectorDrawable, ColorOverrides } from './parser/types';
import { parseAvdXml } from './parser/avdParser';
import { parseShapeShifterJson } from './parser/shapeshifterParser';
import { exportAvdXml } from './export/avdExporter';
import { avdToShapeShifterJson } from './reverse/avdToShapeshifter';
import CanvasPlayer from './components/CanvasPlayer';

import PlaybackControls from './components/PlaybackControls';
import ColorEditor from './components/ColorEditor';
import IconCard from './components/IconCard';
import ThemeToggle from './components/ThemeToggle';
import DocsPage from './components/DocsPage';
import ReversePage from './components/ReversePage';
import InfoPage from './components/InfoPage';

type ExportSize = 24 | 48;
type ExportTone = 'dark' | 'light';
type InitialUiState = {
    page: 'gallery' | 'docs' | 'reverse' | 'info';
    search: string;
    speed: number;
    loop: boolean;
    icon: string;
    panel: boolean;
    exportSize: ExportSize;
    exportTone: ExportTone;
};

function parseInitialUiState(): InitialUiState {
    if (typeof window === 'undefined') {
        return {
            page: 'gallery' as const,
            search: '',
            speed: 1,
            loop: true,
            icon: '',
            panel: false,
            exportSize: 24 as ExportSize,
            exportTone: 'dark' as ExportTone,
        };
    }

    const p = new URLSearchParams(window.location.search);
    const pageParam = p.get('page');
    const page = (pageParam === 'docs' || pageParam === 'reverse' || pageParam === 'info') ? pageParam : 'gallery';
    const speedRaw = Number(p.get('speed'));
    const speed = [0.25, 0.5, 1].includes(speedRaw) ? speedRaw : 1;
    const loop = p.get('loop') !== '0';
    const exportSizeRaw = Number(p.get('size'));
    const exportSize: ExportSize = exportSizeRaw === 48 ? 48 : 24;
    const exportTone: ExportTone = p.get('tone') === 'light' ? 'light' : 'dark';

    return {
        page,
        search: p.get('q') || '',
        speed,
        loop,
        icon: p.get('icon') || '',
        panel: p.get('panel') === '1',
        exportSize,
        exportTone,
    };
}

export interface IconEntry {
    id: string;
    name: string;
    fileName: string;
    avd: AnimatedVectorDrawable;
}

export default function App() {
    const initialUi = parseInitialUiState();
    const [icons, setIcons] = useState<IconEntry[]>([]);
    const [selectedIcon, setSelectedIcon] = useState<IconEntry | null>(null);
    const [playing, setPlaying] = useState(false);
    const [loop, setLoop] = useState(initialUi.loop);
    const [speed, setSpeed] = useState(initialUi.speed);
    const [currentTime, setCurrentTime] = useState(0);
    const [colorOverrides, setColorOverrides] = useState<ColorOverrides>(new Map());
    const [searchQuery, setSearchQuery] = useState(initialUi.search);
    const [panelOpen, setPanelOpen] = useState(initialUi.panel);
    const [activePage, setActivePage] = useState<'gallery' | 'docs' | 'reverse' | 'info'>(initialUi.page);
    const [pendingIconId, setPendingIconId] = useState(initialUi.icon);
    const [exportSize, setExportSize] = useState<ExportSize>(initialUi.exportSize);
    const [exportTone, setExportTone] = useState<ExportTone>(initialUi.exportTone);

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

    useEffect(() => {
        if (activePage !== 'gallery') return;

        const handleWindowDragOver = (e: DragEvent) => {
            e.preventDefault();
        };

        const handleWindowDrop = async (e: DragEvent) => {
            e.preventDefault();
            const files = e.dataTransfer?.files;
            if (!files || files.length === 0) return;

            const file = files[0];
            try {
                const text = await file.text();
                const content = text.trim();
                const avd = content.startsWith('{') ? parseShapeShifterJson(content) : parseAvdXml(content);

                // Add to icons list and select it
                const newIcon: IconEntry = {
                    id: file.name + '-' + Date.now(),
                    name: file.name.replace(/\.[^/.]+$/, ''),
                    fileName: file.name,
                    avd
                };

                setIcons(prev => [newIcon, ...prev]);
                setSelectedIcon(newIcon);
                setCurrentTime(0);
                setPlaying(avd.animations.length > 0);
                setColorOverrides(new Map());
                setPanelOpen(true);

            } catch (err) {
                console.error("Failed to parse dragged file for gallery:", err);
            }
        };

        window.addEventListener('dragover', handleWindowDragOver);
        window.addEventListener('drop', handleWindowDrop);

        return () => {
            window.removeEventListener('dragover', handleWindowDragOver);
            window.removeEventListener('drop', handleWindowDrop);
        };
    }, [activePage]);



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

    const handleReversePreview = useCallback((avd: AnimatedVectorDrawable, name: string) => {
        const icon: IconEntry = {
            id: 'reverse-preview-' + Date.now(),
            name: name.replace(/\.[^/.]+$/, ''),
            fileName: name,
            avd
        };
        setSelectedIcon(icon);
        setCurrentTime(0);
        setPlaying(avd.animations.length > 0);
        setColorOverrides(new Map());
        setPanelOpen(true);
    }, []);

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

    const handleExport = useCallback((sizeDp: ExportSize = exportSize, tone: ExportTone = exportTone) => {
        if (!selectedIcon) return;
        const tintColor = tone === 'dark' ? '#000000' : '#ffffff';
        const xml = exportAvdXml(selectedIcon.avd, colorOverrides, { sizeDp, tintColor });
        const blob = new Blob([xml], { type: 'text/xml' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        // Use the vector drawable name (e.g. "searchtoclose") or fallback to icon name
        const animName = (selectedIcon.avd.drawable.name || selectedIcon.name)
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '_')
            .replace(/^_|_$/g, '');
        a.download = `avd_${animName}_${sizeDp}dp_${tone}.xml`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }, [selectedIcon, colorOverrides, exportSize, exportTone]);

    const handleDownloadShapeshifter = useCallback(() => {
        if (!selectedIcon) return;
        const json = avdToShapeShifterJson(selectedIcon.avd);
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const animName = (selectedIcon.avd.drawable.name || selectedIcon.name)
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '_')
            .replace(/^_|_$/g, '');
        a.download = `${animName}.shapeshifter`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }, [selectedIcon]);

    useEffect(() => {
        if (!pendingIconId || icons.length === 0) return;

        const normalized = pendingIconId.toLowerCase();
        const matched = icons.find(icon =>
            icon.id.toLowerCase() === normalized ||
            icon.fileName.toLowerCase() === normalized ||
            icon.name.toLowerCase().replace(/[^a-z0-9]+/g, '_') === normalized,
        );

        if (matched) {
            setSelectedIcon(matched);
            setPanelOpen(true);
            setCurrentTime(0);
            setPlaying(matched.avd.animations.length > 0);
            setColorOverrides(new Map());
        }

        setPendingIconId('');
    }, [pendingIconId, icons]);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const params = new URLSearchParams();
        if (activePage !== 'gallery') params.set('page', activePage);
        if (searchQuery) params.set('q', searchQuery);
        if (!loop) params.set('loop', '0');
        if (speed !== 1) params.set('speed', String(speed));
        if (selectedIcon) params.set('icon', selectedIcon.id);
        if (panelOpen && selectedIcon) params.set('panel', '1');
        if (exportSize !== 24) params.set('size', String(exportSize));
        if (exportTone !== 'dark') params.set('tone', exportTone);

        const query = params.toString();
        const next = `${window.location.pathname}${query ? `?${query}` : ''}`;
        if (next !== `${window.location.pathname}${window.location.search}`) {
            window.history.replaceState(null, '', next);
        }
    }, [activePage, searchQuery, loop, speed, selectedIcon, panelOpen, exportSize, exportTone]);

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
                <div
                    className={`nav-item ${activePage === 'reverse' ? 'active' : ''}`}
                    onClick={() => setActivePage('reverse')}
                >
                    <span className="material-symbols-rounded">swap_horiz</span>
                    <span className="nav-label">Reverse</span>
                </div>
                <div
                    className={`nav-item ${activePage === 'info' ? 'active' : ''}`}
                    onClick={() => setActivePage('info')}
                >
                    <span className="material-symbols-rounded">info</span>
                    <span className="nav-label">Info</span>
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
                ) : activePage === 'info' ? (
                    <InfoPage />
                ) : activePage === 'docs' ? (
                    <div className="docs-content">
                        <DocsPage />
                    </div>
                ) : (
                    <div className="reverse-content" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                        <header className="header" style={{ paddingLeft: '32px' }}>
                            <div className="logo">
                                <h2>Reverse</h2>
                            </div>
                        </header>
                        <ReversePage onPreview={handleReversePreview} />
                    </div>
                )}
            </div>

            {/* Right details panel (slide-in) */}
            <div className={`details-backdrop ${panelOpen ? 'open' : ''}`} onClick={closePanel} />
            <div className={`details-panel ${panelOpen ? 'open' : ''}`}>
                <div className="panel-header">
                    <div className="panel-title-wrap">
                        <span className="panel-kicker">Details</span>
                        <h2>{selectedIcon?.name || 'Icon'}</h2>
                    </div>
                    <button className="close-btn" onClick={closePanel}>
                        <span className="material-symbols-rounded" style={{ fontSize: 18 }}>close</span>
                    </button>
                </div>

                {selectedIcon && (
                    <>
                        <div className="preview-box detail-section">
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

                        <div className="detail-section">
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
                        </div>

                        <div className="info-grid-box detail-section">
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

                        <div className="color-editor-box detail-section">
                            <ColorEditor
                                drawable={selectedIcon.avd.drawable}
                                colorOverrides={colorOverrides}
                                onColorChange={handleColorChange}
                            />
                        </div>

                        <div className="export-presets detail-section">
                            <div className="preset-row">
                                <span className="preset-label">Size</span>
                                <div className="preset-group">
                                    <button
                                        className={`preset-btn ${exportSize === 24 ? 'active' : ''}`}
                                        onClick={() => setExportSize(24)}
                                    >
                                        24dp
                                    </button>
                                    <button
                                        className={`preset-btn ${exportSize === 48 ? 'active' : ''}`}
                                        onClick={() => setExportSize(48)}
                                    >
                                        48dp
                                    </button>
                                </div>
                            </div>
                            <div className="preset-row">
                                <span className="preset-label">Tone</span>
                                <div className="preset-group">
                                    <button
                                        className={`preset-btn ${exportTone === 'dark' ? 'active' : ''}`}
                                        onClick={() => setExportTone('dark')}
                                    >
                                        Dark
                                    </button>
                                    <button
                                        className={`preset-btn ${exportTone === 'light' ? 'active' : ''}`}
                                        onClick={() => setExportTone('light')}
                                    >
                                        Light
                                    </button>
                                </div>
                            </div>
                        </div>

                        <div className="export-actions">
                            <button className="btn-export" onClick={() => handleExport()}>
                                <span className="material-symbols-rounded" style={{ fontSize: 18 }}>download</span>
                                Export {exportSize}dp {exportTone}
                            </button>
                            <button
                                className="btn-export-icon"
                                onClick={handleDownloadShapeshifter}
                                title="Download .shapeshifter"
                            >
                                <span className="material-symbols-rounded">auto_transmission</span>
                            </button>
                        </div>
                    </>
                )}
            </div>

        </div>
    );
}
