import { useState, useCallback, useEffect, useMemo } from 'react';
import appLogo from './assets/images/app_logo.svg';
import type { AnimatedVectorDrawable, ColorOverrides } from './parser/types';
import { parseAvdXml } from './parser/avdParser';
import { parseShapeShifterJson } from './parser/shapeshifterParser';
import { exportAvdXml } from './export/avdExporter';
import { avdToShapeShifterJson } from './reverse/avdToShapeshifter';
import CanvasPlayer from './components/CanvasPlayer';

import PlaybackControls from './components/PlaybackControls';
import ColorEditor from './components/ColorEditor';
import IconCard from './components/IconCard';
import DownloadSheet, { type DownloadOption } from './components/DownloadSheet';
import ThemeToggle from './components/ThemeToggle';
import DocsPage from './components/DocsPage';
import ReversePage from './components/ReversePage';
import InfoPage from './components/InfoPage';
import MeshGradientPage from './components/MeshGradientPage';
import GeneratorDialog, { type GeneratedEntry } from './components/generator/GeneratorDialog';
import { BEHAVIORS, BEHAVIOR_LABEL, type Behavior, type ShapeShifterDoc } from './generator/recipes';
import { classify, type BehaviorInfo } from './generator/playback';
import { animateLayout } from './layoutTransition';
import { applyColorOverrides, useNeoShapeShifterUrl } from './export/neoShapeShifter';

type InitialUiState = {
    page: 'gallery' | 'docs' | 'reverse' | 'info' | 'mesh';
    search: string;
    speed: number;
    loop: boolean;
    icon: string;
    panel: boolean;
    behavior: Behavior | 'all';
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
            behavior: 'all' as const,
        };
    }

    const p = new URLSearchParams(window.location.search);
    const pageParam = p.get('page');
    const page = (pageParam === 'docs' || pageParam === 'reverse' || pageParam === 'info' || pageParam === 'mesh') ? pageParam : 'gallery';
    const speedRaw = Number(p.get('speed'));
    const speed = [0.25, 0.5, 1].includes(speedRaw) ? speedRaw : 1;
    const loop = p.get('loop') !== '0';
    return {
        page,
        search: p.get('q') || '',
        speed,
        loop,
        icon: p.get('icon') || '',
        panel: p.get('panel') === '1',
        behavior: (['loop', 'reverse'] as const).find(b => b === p.get('b')) ?? 'all',
    };
}

export interface IconEntry {
    id: string;
    name: string;
    fileName: string;
    avd: AnimatedVectorDrawable;
    /** Overrides the automatic behavior. */
    behavior?: Behavior;
    /** This animation's own name, when the icon has several. */
    animationName?: string;
    /** Every animation of this icon, itself included. */
    animations?: IconEntry[];
}

/** True when both entries are the same icon, whichever of its animations they hold. */
function isSameIcon(a: IconEntry | null, b: IconEntry): boolean {
    return !!a && (a.id === b.id || !!a.animations?.some(i => i.id === b.id));
}

export default function App() {
    const initialUi = parseInitialUiState();
    const [icons, setIcons] = useState<IconEntry[]>([]);
    const [selectedIcon, setSelectedIcon] = useState<IconEntry | null>(null);
    const [playing, setPlaying] = useState(false);
    const [reversed, setReversed] = useState(false);
    const [loop, setLoop] = useState(initialUi.loop);
    const [speed, setSpeed] = useState(initialUi.speed);
    const [currentTime, setCurrentTime] = useState(0);
    const [colorOverrides, setColorOverrides] = useState<ColorOverrides>(new Map());
    const [searchQuery, setSearchQuery] = useState(initialUi.search);
    const [panelOpen, setPanelOpen] = useState(initialUi.panel);
    const [activePage, setActivePage] = useState<'gallery' | 'docs' | 'reverse' | 'info' | 'mesh'>(initialUi.page);
    const [pendingIconId, setPendingIconId] = useState(initialUi.icon);
    const [generatorOpen, setGeneratorOpen] = useState(false);
    const [behaviorFilter, setBehaviorFilter] = useState<Behavior | 'all'>(initialUi.behavior);


    // Load built-in samples on mount
    useEffect(() => {
        const loadSamples = async () => {
            type SampleFile = { file: string; name: string; behavior?: Behavior };
            type SampleEntry = SampleFile | { name: string; animations: SampleFile[] };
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

            const loadFile = async (sample: SampleFile): Promise<IconEntry | null> => {
                try {
                    const resp = await fetch(sample.file);
                    if (!resp.ok) return null;
                    const text = await resp.text();
                    const ext = sample.file.split('.').pop()?.toLowerCase();
                    const avd = ext === 'xml' ? parseAvdXml(text) : parseShapeShifterJson(text);
                    return {
                        id: sample.file,
                        name: sample.name,
                        fileName: sample.file.split('/').pop() || '',
                        avd,
                        behavior: sample.behavior,
                    };
                } catch (e) {
                    console.warn(`Failed to load sample ${sample.file}:`, e);
                    return null;
                }
            };

            const loaded: IconEntry[] = [];
            for (const sample of sampleFiles) {
                if (!('animations' in sample)) {
                    const icon = await loadFile(sample);
                    if (icon) loaded.push(icon);
                    continue;
                }
                // One icon with several animations: its card shows the first one.
                const animations: IconEntry[] = [];
                for (const file of sample.animations) {
                    const icon = await loadFile(file);
                    if (icon) animations.push({ ...icon, name: sample.name, animationName: file.name });
                }
                if (animations.length > 1) animations.forEach(i => { i.animations = animations; });
                if (animations.length > 0) loaded.push(animations[0]);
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
        if (isSameIcon(selectedIcon, icon)) {
            animateLayout(() => {
                setPanelOpen(false);
                setSelectedIcon(null);
                setPlaying(false);
            });
            return;
        }
        const open = () => {
            setSelectedIcon(icon);
            setCurrentTime(0);
            setPlaying(icon.avd.animations.length > 0);
            setColorOverrides(new Map());
            setPanelOpen(true);
        };
        // Switching icons in an open panel changes no layout, so no transition.
        if (panelOpen) open();
        else animateLayout(open);
    }, [selectedIcon, panelOpen]);

    // Another animation of the open icon: same panel, played from the start.
    const selectAnimation = useCallback((icon: IconEntry) => {
        setSelectedIcon(icon);
        setCurrentTime(0);
        setPlaying(icon.avd.animations.length > 0);
        setColorOverrides(new Map());
    }, []);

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

    const handleGenerated = useCallback(({ name, fileName, avd }: GeneratedEntry) => {
        const icon: IconEntry = { id: `generated-${Date.now()}`, name, fileName, avd };
        setIcons(prev => [icon, ...prev]);
        setSelectedIcon(icon);
        setCurrentTime(0);
        setPlaying(true);
        setColorOverrides(new Map());
        setPanelOpen(true);
        setGeneratorOpen(false);
    }, []);

    const closeGenerator = useCallback(() => setGeneratorOpen(false), []);

    const closePanel = useCallback(() => {
        animateLayout(() => {
            setPanelOpen(false);
            setSelectedIcon(null);
            setPlaying(false);
        });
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

    const handleReverseToggle = useCallback(() => {
        setReversed(r => !r);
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
        const xml = exportAvdXml(selectedIcon.avd, colorOverrides, { sizeDp: 24, tintColor: '#ffffff' });
        const blob = new Blob([xml], { type: 'text/xml' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        // Use the vector drawable name (e.g. "searchtoclose") or fallback to icon name
        const animName = (selectedIcon.avd.drawable.name || selectedIcon.name)
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '_')
            .replace(/^_|_$/g, '');
        a.download = `avd_${animName}_24dp.xml`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }, [selectedIcon, colorOverrides]);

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
        const matched = icons.flatMap(icon => icon.animations ?? [icon]).find(icon =>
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
        if (behaviorFilter !== 'all') params.set('b', behaviorFilter);
        if (!loop) params.set('loop', '0');
        if (speed !== 1) params.set('speed', String(speed));
        if (selectedIcon) params.set('icon', selectedIcon.id);
        if (panelOpen && selectedIcon) params.set('panel', '1');
        const query = params.toString();
        const next = `${window.location.pathname}${query ? `?${query}` : ''}`;
        if (next !== `${window.location.pathname}${window.location.search}`) {
            window.history.replaceState(null, '', next);
        }
    }, [activePage, searchQuery, behaviorFilter, loop, speed, selectedIcon, panelOpen]);

    // Loop / Reverse for every icon, from its first and last frames.
    const behaviorInfo = useMemo(() => {
        const map = new Map<string, BehaviorInfo>();
        for (const i of icons) map.set(i.id, classify(i.avd, i.behavior));
        return map;
    }, [icons]);
    const selectedInfo = useMemo(
        () => (selectedIcon ? behaviorInfo.get(selectedIcon.id) ?? classify(selectedIcon.avd, selectedIcon.behavior) : null),
        [selectedIcon, behaviorInfo],
    );
    const selectedBehavior = selectedInfo?.playback.behavior;

    // Loop icons keep playing; Reverse icons play once and stop.
    useEffect(() => {
        if (!selectedBehavior) return;
        setReversed(false);
        setLoop(selectedBehavior === 'loop');
    }, [selectedIcon?.id, selectedBehavior]);

    const neoProject = useMemo(() => {
        if (!selectedIcon) return null;
        const doc: ShapeShifterDoc = JSON.parse(avdToShapeShifterJson(selectedIcon.avd));
        return applyColorOverrides(doc, colorOverrides);
    }, [selectedIcon, colorOverrides]);
    const neoUrl = useNeoShapeShifterUrl(neoProject);
    const [downloadOpen, setDownloadOpen] = useState(false);
    const closeDownload = useCallback(() => setDownloadOpen(false), []);
    const fileStem = selectedIcon
        ? (selectedIcon.avd.drawable.name || selectedIcon.name).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')
        : '';
    const downloadOptions: DownloadOption[] = [
        { id: 'avd', icon: 'android', label: 'Animated Vector Drawable', detail: `avd_${fileStem}_24dp.xml · Android XML with your colors`, onSelect: handleExport },
        { id: 'shapeshifter', icon: 'auto_transmission', label: 'ShapeShifter project', detail: `${fileStem}.shapeshifter · open in any ShapeShifter`, onSelect: handleDownloadShapeshifter },
    ];

    const searched = searchQuery
        ? icons.filter(i => [i.name, ...(i.animations ?? []).map(a => a.animationName ?? '')]
            .some(n => n.toLowerCase().includes(searchQuery.toLowerCase())))
        : icons;
    const behaviorCounts = useMemo(() => {
        const c: Record<Behavior, number> = { loop: 0, reverse: 0 };
        for (const i of searched) { const b = behaviorInfo.get(i.id)?.playback.behavior; if (b) c[b]++; }
        return c;
    }, [searched, behaviorInfo]);
    const filteredIcons = behaviorFilter === 'all'
        ? searched
        : searched.filter(i => behaviorInfo.get(i.id)?.playback.behavior === behaviorFilter);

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
                    className={`nav-item ${activePage === 'mesh' ? 'active' : ''}`}
                    onClick={() => setActivePage('mesh')}
                >
                    <span className="material-symbols-rounded">gradient</span>
                    <span className="nav-label">Mesh</span>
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
                                    <img src={appLogo} alt="Logo" />
                                    <span className="logo-icon-glow" />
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

                        <div className="behavior-chips" role="radiogroup" aria-label="Filter icons by behavior">
                            {([{ value: 'all', label: 'All', symbol: 'apps', hint: 'Every icon.' }, ...BEHAVIORS] as const).map(b => {
                                const selected = behaviorFilter === b.value;
                                const count = b.value === 'all' ? searched.length : behaviorCounts[b.value];
                                return (
                                    <button key={b.value} role="radio" aria-checked={selected} title={b.hint}
                                        className={`gen-chip behavior-${b.value} ${selected ? 'selected' : ''}`}
                                        onClick={() => setBehaviorFilter(b.value)}>
                                        <span className="material-symbols-rounded">{selected ? 'check' : b.symbol}</span>
                                        {b.label}
                                        <span className="behavior-chip-count">{count}</span>
                                    </button>
                                );
                            })}
                        </div>

                        {/* Content area */}
                        <div className="scroll-area">
                            {/* Icon grid */}
                            <div className="grid-container">
                                {filteredIcons.map(icon => (
                                    <IconCard
                                        key={icon.id}
                                        icon={icon}
                                        isSelected={isSameIcon(selectedIcon, icon)}
                                        behavior={behaviorInfo.get(icon.id)?.playback.behavior}
                                        onClick={() => selectIcon(icon)}
                                    />
                                ))}
                            </div>

                            {icons.length > 0 && filteredIcons.length === 0 && (
                                <div className="empty-state">
                                    <p>No {behaviorFilter !== 'all' ? BEHAVIOR_LABEL[behaviorFilter] + ' ' : ''}icons{searchQuery ? ` match “${searchQuery}”` : ''}.</p>
                                </div>
                            )}
                            {icons.length === 0 && (
                                <div className="empty-state">
                                    <p>Loading sample icons...</p>
                                </div>
                            )}
                        </div>

                        <button className="gen-fab" onClick={() => setGeneratorOpen(true)}>
                            <span className="material-symbols-rounded">auto_awesome</span>
                            Generate icon
                        </button>
                    </>
                ) : activePage === 'info' ? (
                    <InfoPage />
                ) : activePage === 'docs' ? (
                    <div className="docs-content">
                        <DocsPage />
                    </div>
                ) : activePage === 'mesh' ? (
                    <MeshGradientPage />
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
                        <h2>{selectedIcon?.name || 'Icon'}</h2>
                    </div>
                    <button className="close-btn" onClick={closePanel}>
                        <span className="material-symbols-rounded" style={{ fontSize: 18 }}>close</span>
                    </button>
                </div>

                {selectedIcon && (
                    <>
                        {selectedIcon.animations && (
                            <div className="animation-chips" role="radiogroup" aria-label="Animation">
                                {selectedIcon.animations.map(a => (
                                    <button key={a.id} role="radio" aria-checked={a.id === selectedIcon.id}
                                        className={`gen-chip ${a.id === selectedIcon.id ? 'selected' : ''}`}
                                        onClick={() => selectAnimation(a)}>
                                        {a.animationName}
                                    </button>
                                ))}
                            </div>
                        )}

                        <div className="player-stage detail-section">
                            <div className="player-stage-header">
                                <div>
                                    <span className="player-stage-label">Preview</span>
                                    <p className="player-stage-subtitle">Inspect motion, timing and color before export.</p>
                                </div>
                                <div className="player-stage-meta">
                                    {selectedBehavior && <span className={`player-meta-pill behavior-pill behavior-${selectedBehavior}`}>{BEHAVIOR_LABEL[selectedBehavior]}</span>}
                                    <span className="player-meta-pill">{selectedIcon.avd.drawable.viewportWidth}×{selectedIcon.avd.drawable.viewportHeight}</span>
                                    <span className="player-meta-pill">{selectedIcon.avd.totalDuration}ms</span>
                                </div>
                            </div>

                            <div className="preview-box">
                                <CanvasPlayer
                                    avd={selectedIcon.avd}
                                    colorOverrides={colorOverrides}
                                    playing={playing}
                                    reversed={reversed}
                                    loop={loop}
                                    speed={speed}
                                    currentTime={currentTime}
                                    onTimeUpdate={handleTimeUpdate}
                                    onEnded={handleEnded}
                                    canvasSize={200}
                                    seamless={selectedBehavior === 'loop'}
                                />
                            </div>

                            <PlaybackControls
                                playing={playing}
                                onTogglePlay={handleTogglePlay}
                                onRestart={handleRestart}
                                loop={loop}
                                onLoopToggle={handleLoopToggle}
                                reversed={reversed}
                                onReverseToggle={handleReverseToggle}
                                speed={speed}
                                onSpeedChange={setSpeed}
                                currentTime={currentTime}
                                totalDuration={selectedIcon.avd.totalDuration}
                                onSeek={handleSeek}
                                disabled={false}
                            />
                        </div>

                        <div className="color-editor-box detail-section">
                            <ColorEditor
                                drawable={selectedIcon.avd.drawable}
                                colorOverrides={colorOverrides}
                                onColorChange={handleColorChange}
                            />
                        </div>

                        <div className="export-actions">
                            <button className="btn-export" onClick={() => setDownloadOpen(true)} aria-haspopup="dialog">
                                <span className="material-symbols-rounded" style={{ fontSize: 18 }}>download</span>
                                Download
                            </button>
                            <a
                                className="btn-neo"
                                href={neoUrl ?? undefined}
                                aria-disabled={!neoUrl}
                                target="_blank"
                                rel="noopener"
                                title="Open this icon in NeoShapeShifter to keep editing (new tab)"
                            >
                                <span className="material-symbols-rounded" style={{ fontSize: 18 }}>auto_transmission</span>
                                Edit in Neo
                            </a>
                        </div>
                        <DownloadSheet open={downloadOpen} title={`Download ${selectedIcon.name}${selectedIcon.animationName ? ` · ${selectedIcon.animationName}` : ''}`} options={downloadOptions} onClose={closeDownload} />
                    </>
                )}
            </div>

            <GeneratorDialog open={generatorOpen} onClose={closeGenerator} onAdd={handleGenerated} />
        </div>
    );
}
