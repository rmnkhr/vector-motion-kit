import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AnimatedVectorDrawable } from '../../parser/types';
import {
    loadCatalog, ensureSymbolFont, STYLE_FONT_FAMILY,
    type CatalogIcon, type SymbolStyle, type Glyph,
} from '../../generator/glyphs';
import {
    RECIPES, BEHAVIORS, SLASH_MATCH_LIMIT, defaultValues, playbackLabel,
    type Recipe, type RecipeContext, type ParamValues, type ParamDef, type ShapeShifterDoc,
    type Behavior, type Playback, type LoopRepeat,
} from '../../generator/recipes';
import { buildIcon, loadRecipeGlyphs, scoreSlashMatch } from '../../generator/build';
import { allowedBehaviors, endpointDiff, LOOP_DIFF_LIMIT } from '../../generator/playback';
import { useNeoShapeShifterUrl } from '../../export/neoShapeShifter';
import LoopPreview from './LoopPreview';
import DownloadSheet, { type DownloadOption } from '../DownloadSheet';
import { exportAvdXml } from '../../export/avdExporter';

export interface GeneratedEntry {
    name: string;
    fileName: string;
    avd: AnimatedVectorDrawable;
}

interface GeneratorDialogProps {
    open: boolean;
    onClose: () => void;
    onAdd: (entry: GeneratedEntry) => void;
}

type Step = 'icon' | 'recipe' | 'params';

const PAGE = 240;
const STYLES: { value: SymbolStyle; label: string }[] = [
    { value: 'rounded', label: 'Rounded' },
    { value: 'outlined', label: 'Outlined' },
    { value: 'sharp', label: 'Sharp' },
];

interface Built {
    avd: AnimatedVectorDrawable;
    doc: ShapeShifterDoc;
    /** Recipe's default playback for these values. */
    playback: Playback;
    loopable: boolean;
    diff: number;
}

function makeBuilt(r: Recipe, c: RecipeContext, glyphs: Glyph[], v: ParamValues): Built {
    const { avd, doc } = buildIcon(r, c, glyphs, v);
    const diff = endpointDiff(avd);
    return { avd, doc, playback: r.defaultPlayback(v), loopable: diff <= LOOP_DIFF_LIMIT, diff };
}

/** The wanted playback if the animation allows it, else the recipe's default, else the first allowed one. */
function resolvePlayback(want: Playback | null, b: Built): Playback {
    const allowed = allowedBehaviors(b.loopable);
    if (want && allowed.includes(want.behavior)) return want;
    if (allowed.includes(b.playback.behavior)) return b.playback;
    return { behavior: allowed[0], repeat: b.playback.behavior === 'loop' ? b.playback.repeat : 'forever' };
}

export default function GeneratorDialog({ open, onClose, onAdd }: GeneratorDialogProps) {
    const [step, setStep] = useState<Step>('icon');
    const [catalog, setCatalog] = useState<CatalogIcon[] | null>(null);
    const [catalogError, setCatalogError] = useState('');
    const [query, setQuery] = useState('');
    const [style, setStyle] = useState<SymbolStyle>('rounded');
    const [fill, setFill] = useState(false);
    const [pairsOnly, setPairsOnly] = useState(false);
    const [limit, setLimit] = useState(PAGE);
    const [icon, setIcon] = useState<CatalogIcon | null>(null);
    const [recipe, setRecipe] = useState<Recipe | null>(null);
    const [values, setValues] = useState<ParamValues>({});
    const [previews, setPreviews] = useState<Record<string, Built | { error: string }>>({});
    const [current, setCurrent] = useState<Built | null>(null);
    const [buildError, setBuildError] = useState('');
    const [slashMatch, setSlashMatch] = useState<number | undefined>(undefined);
    const [behaviorFilter, setBehaviorFilter] = useState<Behavior | 'all'>('all');
    const [wanted, setWanted] = useState<Playback | null>(null);
    const matchCache = useRef(new Map<string, number>());

    // ── Data ────────────────────────────────────────────────────────────
    useEffect(() => {
        if (!open || catalog) return;
        loadCatalog().then(setCatalog, e => setCatalogError(String(e)));
    }, [open, catalog]);

    useEffect(() => {
        if (open) ensureSymbolFont(style);
    }, [open, style]);

    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open, onClose]);

    const filtered = useMemo(() => {
        if (!catalog) return [];
        const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
        const pool = pairsOnly ? catalog.filter(i => i.pair !== 0) : catalog;
        if (!tokens.length) return pool;
        const q = tokens.join('_');
        // Rank: exact name, name prefix, word in name, tag word prefix, substring anywhere.
        // The catalog is already sorted by popularity, and the sort is stable.
        const rank = (i: CatalogIcon): number => {
            if (i.name === q) return 0;
            if (i.name.startsWith(q)) return 1;
            const words = i.name.split('_');
            if (tokens.every(t => words.some(w => w.startsWith(t)))) return 2;
            const tagWords = i.tags.split(' ');
            if (tokens.every(t => words.some(w => w.startsWith(t)) || tagWords.some(w => w.startsWith(t)))) return 3;
            if (tokens.every(t => `${i.name} ${i.tags}`.includes(t))) return 4;
            return -1;
        };
        return pool
            .map(i => [i, rank(i)] as const)
            .filter(([, r]) => r >= 0)
            .sort((a, b) => a[1] - b[1])
            .map(([i]) => i);
    }, [catalog, query, pairsOnly]);

    useEffect(() => setLimit(PAGE), [query, pairsOnly]);

    const ctx: RecipeContext | null = useMemo(
        () => (icon ? { name: icon.name, pair: icon.pair, style, fill, slashMatch } : null),
        [icon, style, fill, slashMatch],
    );

    /** Load a recipe's glyphs and, for the slash recipe, measure the pair once per style. */
    const prepare = useCallback(async (r: Recipe, base: RecipeContext): Promise<{ glyphs: Glyph[]; ctx: RecipeContext }> => {
        const glyphs = await loadRecipeGlyphs(r, base);
        if (r.id !== 'slash') return { glyphs, ctx: base };
        const key = `${base.style}/${base.fill}/${glyphs[0].name}`;
        let score = matchCache.current.get(key);
        if (score === undefined) {
            score = scoreSlashMatch(base, glyphs);
            matchCache.current.set(key, score);
        }
        return { glyphs, ctx: { ...base, slashMatch: score } };
    }, []);

    const applicable = useMemo(() => (ctx ? RECIPES.filter(r => r.appliesTo(ctx)) : []), [ctx]);
    const shown = behaviorFilter === 'all' ? applicable : applicable.filter(r => r.supports.includes(behaviorFilter));

    // Recipe step: build every applicable recipe with its defaults.
    useEffect(() => {
        if (!open || step !== 'recipe' || !icon) return;
        let cancelled = false;
        setPreviews({});
        const base: RecipeContext = { name: icon.name, pair: icon.pair, style, fill };
        for (const r of RECIPES.filter(x => x.appliesTo(base))) {
            prepare(r, base).then(({ glyphs, ctx: c }) => {
                if (cancelled) return;
                if (r.id === 'slash') setSlashMatch(c.slashMatch);
                const v = defaultValues(r.params(c), r, behaviorFilter);
                setPreviews(p => ({ ...p, [r.id]: makeBuilt(r, c, glyphs, v) }));
            }).catch(e => !cancelled && setPreviews(p => ({ ...p, [r.id]: { error: String(e.message ?? e) } })));
        }
        return () => { cancelled = true; };
    }, [open, step, icon, style, fill, prepare, behaviorFilter]);

    // Params step: rebuild on every change.
    useEffect(() => {
        if (!open || step !== 'params' || !icon || !recipe) return;
        let cancelled = false;
        const base: RecipeContext = { name: icon.name, pair: icon.pair, style, fill };
        prepare(recipe, base).then(({ glyphs, ctx: c }) => {
            if (cancelled) return;
            if (recipe.id === 'slash') setSlashMatch(c.slashMatch);
            setCurrent(makeBuilt(recipe, c, glyphs, values));
            setBuildError('');
        }).catch(e => !cancelled && setBuildError(String(e.message ?? e)));
        return () => { cancelled = true; };
    }, [open, step, icon, recipe, values, style, fill, prepare]);

    // ── Navigation ──────────────────────────────────────────────────────
    const pickIcon = (i: CatalogIcon) => {
        setIcon(i);
        setSlashMatch(undefined);
        setStep('recipe');
    };

    const pickRecipe = (r: Recipe) => {
        if (!ctx) return;
        setRecipe(r);
        const v = defaultValues(r.params(ctx), r, behaviorFilter);
        setValues(v);
        setWanted(behaviorFilter === 'all' ? null : {
            behavior: behaviorFilter,
            repeat: r.defaultPlayback(v).repeat,
        });
        setCurrent(null);
        setStep('params');
    };

    const back = () => setStep(step === 'params' ? 'recipe' : 'icon');

    const iconLabel = icon?.name ?? '';
    const docName = current?.doc.layers.vectorLayer.name as string | undefined;
    const neoUrl = useNeoShapeShifterUrl(current?.doc ?? null);
    const [downloadOpen, setDownloadOpen] = useState(false);
    const closeDownload = useCallback(() => setDownloadOpen(false), []);

    const download = () => {
        if (!current || !docName) return;
        const blob = new Blob([JSON.stringify(current.doc, null, 2)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `${docName}.shapeshifter`;
        a.click();
        URL.revokeObjectURL(a.href);
    };

    const playback = current ? resolvePlayback(wanted, current) : null;

    const downloadAvd = () => {
        if (!current || !docName) return;
        const xml = exportAvdXml(current.avd, undefined, { sizeDp: 24, tintColor: '#ffffff' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([xml], { type: 'text/xml' }));
        a.download = `avd_${docName}_24dp.xml`;
        a.click();
        URL.revokeObjectURL(a.href);
    };

    const downloadOptions: DownloadOption[] = [
        { id: 'avd', icon: 'android', label: 'Animated Vector Drawable', detail: `avd_${docName ?? ''}_24dp.xml · Android XML`, onSelect: downloadAvd },
        { id: 'shapeshifter', icon: 'auto_transmission', label: 'ShapeShifter project', detail: `${docName ?? ''}.shapeshifter · open in any ShapeShifter`, onSelect: download },
    ];

    const add = () => {
        if (!current || !recipe || !docName) return;
        onAdd({ name: `${iconLabel} · ${recipe.name}`, fileName: `${docName}.shapeshifter`, avd: current.avd });
    };

    if (!open) return null;

    const glyphStyle = (size: number) => ({
        fontFamily: `'${STYLE_FONT_FAMILY[style]}'`,
        fontSize: size,
        fontVariationSettings: `'FILL' ${fill ? 1 : 0}, 'wght' 400, 'GRAD' 0, 'opsz' 24`,
    });

    const stepIndex = step === 'icon' ? 0 : step === 'recipe' ? 1 : 2;
    const titles = ['Choose an icon', 'Choose a recipe', 'Adjust the animation'];

    return (
        <div className="gen-scrim" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
            <div className="gen-dialog" role="dialog" aria-modal="true" aria-label="Generate animated icon">
                <header className="gen-header">
                    {step !== 'icon' ? (
                        <button className="gen-icon-btn" onClick={back} aria-label="Back">
                            <span className="material-symbols-rounded">arrow_back</span>
                        </button>
                    ) : (
                        <span className="gen-header-icon material-symbols-rounded">auto_awesome</span>
                    )}
                    <div className="gen-header-text">
                        <h2>{titles[stepIndex]}</h2>
                        <ol className="gen-steps">
                            {['Icon', 'Recipe', 'Parameters'].map((s, k) => (
                                <li key={s} className={k === stepIndex ? 'active' : k < stepIndex ? 'done' : ''}>
                                    <span className="gen-step-num">{k < stepIndex ? '✓' : k + 1}</span>{s}
                                </li>
                            ))}
                        </ol>
                    </div>
                    <button className="gen-icon-btn" onClick={onClose} aria-label="Close">
                        <span className="material-symbols-rounded">close</span>
                    </button>
                </header>

                {/* ── Step 1: icon list ───────────────────────────────── */}
                {step === 'icon' && (
                    <>
                        <div className="gen-toolbar">
                            <div className="search-bar gen-search">
                                <span className="material-symbols-rounded" style={{ opacity: 0.5, fontSize: 18 }}>search</span>
                                <input
                                    autoFocus
                                    type="text"
                                    placeholder="Search Material Symbols…"
                                    value={query}
                                    onChange={e => setQuery(e.target.value)}
                                />
                            </div>
                            <StyleControls style={style} fill={fill} onStyle={setStyle} onFill={setFill} />
                            <button className={`gen-chip ${pairsOnly ? 'selected' : ''}`} onClick={() => setPairsOnly(p => !p)}>
                                <span className="material-symbols-rounded">{pairsOnly ? 'check' : 'toggle_on'}</span>
                                On / off pairs
                            </button>
                        </div>
                        <div className="gen-body">
                            {catalogError && <p className="gen-empty">Could not load the icon catalog: {catalogError}</p>}
                            {!catalog && !catalogError && <p className="gen-empty">Loading icons…</p>}
                            {catalog && (
                                <>
                                    <p className="gen-count">{filtered.length.toLocaleString()} icons</p>
                                    <div className="gen-icon-grid">
                                        {filtered.slice(0, limit).map(i => (
                                            <button key={i.name} className="gen-icon-tile" onClick={() => pickIcon(i)} title={i.name}>
                                                <span style={glyphStyle(28)}>{i.name}</span>
                                                <span className="gen-icon-name">{i.name}</span>
                                                {i.pair !== 0 && <span className="gen-pair-dot" title="Has an on/off pair" />}
                                            </button>
                                        ))}
                                    </div>
                                    {filtered.length > limit && (
                                        <button className="gen-text-btn gen-more" onClick={() => setLimit(l => l + PAGE)}>
                                            Show more ({(filtered.length - limit).toLocaleString()} left)
                                        </button>
                                    )}
                                    {filtered.length === 0 && <p className="gen-empty">No icons match “{query}”.</p>}
                                </>
                            )}
                        </div>
                    </>
                )}

                {/* ── Step 2: recipes ─────────────────────────────────── */}
                {step === 'recipe' && icon && (
                    <div className="gen-body">
                        <div className="gen-selected">
                            <span className="gen-selected-glyph" style={glyphStyle(40)}>{icon.name}</span>
                            <div>
                                <div className="gen-selected-name">{icon.name}</div>
                                <div className="gen-selected-meta">{STYLES.find(s => s.value === style)?.label} · {fill ? 'Filled' : 'Outline'}</div>
                            </div>
                            <div className="gen-selected-controls">
                                <StyleControls style={style} fill={fill} onStyle={setStyle} onFill={setFill} />
                            </div>
                        </div>
                        <div className="gen-filter-row" role="radiogroup" aria-label="Filter recipes by behavior">
                            {([{ value: 'all', label: 'All', symbol: 'apps', hint: 'Every recipe for this icon.' }, ...BEHAVIORS] as const).map(b => (
                                <button key={b.value} role="radio" aria-checked={behaviorFilter === b.value} title={b.hint}
                                    className={`gen-chip ${behaviorFilter === b.value ? 'selected' : ''}`}
                                    onClick={() => setBehaviorFilter(b.value)}>
                                    <span className="material-symbols-rounded">{behaviorFilter === b.value ? 'check' : b.symbol}</span>
                                    {b.label}
                                </button>
                            ))}
                        </div>
                        <div className="gen-recipe-grid">
                            {shown.length === 0 && <p className="gen-empty">No recipe for this icon has that behavior yet.</p>}
                            {shown.map(r => {
                                const p = previews[r.id];
                                const built = p && 'avd' in p ? p : null;
                                const pb = built ? resolvePlayback(behaviorFilter === 'all' ? null : { behavior: behaviorFilter, repeat: built.playback.repeat }, built) : null;
                                return (
                                    <button key={r.id} className="gen-recipe-card" onClick={() => pickRecipe(r)} disabled={!built}>
                                        <div className="gen-recipe-preview">
                                            {built && pb ? <LoopPreview avd={built.avd} playback={pb} size={72} />
                                                : p && 'error' in p ? <span className="gen-error">{p.error}</span>
                                                    : <span className="gen-loading" />}
                                        </div>
                                        <div className="gen-recipe-title">
                                            <span className="material-symbols-rounded">{r.symbol}</span>
                                            {r.name}
                                            {pb && <span className="gen-kind">{playbackLabel(pb)}</span>}
                                        </div>
                                        <p className="gen-recipe-desc">{r.description}</p>
                                        {r.id === 'slash' && slashMatch !== undefined && <MatchNote score={slashMatch} name={icon.name} />}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* ── Step 3: parameters ──────────────────────────────── */}
                {step === 'params' && icon && recipe && ctx && (
                    <>
                        <div className="gen-body gen-params-layout">
                            <div className="gen-stage">
                                <div className="gen-stage-box">
                                    {current && playback ? <LoopPreview avd={current.avd} playback={playback} size={200} /> : <span className="gen-loading" />}
                                </div>
                                {current && playback && (
                                    <div className="gen-stage-meta">
                                        <span className="player-meta-pill">{playbackLabel(playback)}</span>
                                        <span className="player-meta-pill" title={`First and last frames differ on ${current.diff.toFixed(1)}% of ink pixels`}>
                                            {current.loopable ? 'Start = end' : 'Start ≠ end'}
                                        </span>
                                        <span className="player-meta-pill">{current.avd.totalDuration} ms</span>
                                        <span className="player-meta-pill">{STYLES.find(s => s.value === style)?.label}{fill ? ' · Filled' : ''}</span>
                                    </div>
                                )}
                                {current && (
                                    <div className="gen-frames">
                                        {[0, 0.25, 0.5, 0.75, 1].map(f => (
                                            <div key={f} className="gen-frame">
                                                <LoopPreview avd={current.avd} playback={playback ?? current.playback} size={36} still={f} />
                                                <span>{Math.round(f * current.avd.totalDuration)}</span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                                {recipe.id === 'slash' && slashMatch !== undefined && <MatchNote score={slashMatch} name={icon.name} />}
                                {buildError && <p className="gen-error">{buildError}</p>}
                            </div>
                            <div className="gen-form">
                                {current && playback && (
                                    <BehaviorField playback={playback} loopable={current.loopable} presets={recipe.presets}
                                        onChange={(p, preset) => {
                                            if (preset) {
                                                const next = { ...values, ...preset };
                                                setValues(next);
                                                if (p.behavior === 'loop') p = { ...p, repeat: recipe.defaultPlayback(next).repeat };
                                            }
                                            setWanted(p);
                                        }} />
                                )}
                                <div className="gen-field">
                                    <label>Style</label>
                                    <StyleControls style={style} fill={fill} onStyle={setStyle} onFill={setFill} />
                                </div>
                                {recipe.params(ctx).map(p => (
                                    <ParamField key={p.key} def={p} value={values[p.key] ?? p.default}
                                        onChange={val => setValues(v => ({ ...v, [p.key]: val }))} />
                                ))}
                                <button className="gen-text-btn" onClick={() => setValues(defaultValues(recipe.params(ctx)))}>
                                    <span className="material-symbols-rounded">restart_alt</span>
                                    Reset to defaults
                                </button>
                            </div>
                        </div>
                        <footer className="gen-footer">
                            <button className="gen-outlined-btn" onClick={() => setDownloadOpen(true)} disabled={!current} aria-haspopup="dialog">
                                <span className="material-symbols-rounded">download</span>
                                Download
                            </button>
                            <a className="gen-outlined-btn" href={neoUrl ?? undefined} aria-disabled={!neoUrl}
                                target="_blank" rel="noopener"
                                title="Open this icon in NeoShapeShifter to keep editing (new tab)">
                                <span className="material-symbols-rounded">auto_transmission</span>
                                Edit in Neo
                            </a>
                            <button className="gen-filled-btn" onClick={add} disabled={!current}>
                                <span className="material-symbols-rounded">add</span>
                                Add to gallery
                            </button>
                        </footer>
                        <DownloadSheet open={downloadOpen} title={`Download ${iconLabel} · ${recipe?.name ?? ''}`} options={downloadOptions} onClose={closeDownload} />
                    </>
                )}
            </div>
        </div>
    );
}

function BehaviorField({ playback, loopable, presets, onChange }: {
    playback: Playback; loopable: boolean; presets?: Recipe['presets'];
    onChange: (p: Playback, preset?: ParamValues) => void;
}) {
    const allowed = allowedBehaviors(loopable);
    const info = BEHAVIORS.find(b => b.value === playback.behavior)!;
    return (
        <div className="gen-field">
            <label>Behavior</label>
            <div className="gen-filter-row" role="radiogroup" aria-label="Behavior">
                {BEHAVIORS.map(b => {
                    const preset = allowed.includes(b.value) ? undefined : presets?.[b.value];
                    const ok = allowed.includes(b.value) || !!preset;
                    const selected = playback.behavior === b.value;
                    return (
                        <button key={b.value} role="radio" aria-checked={selected} disabled={!ok}
                            title={ok ? b.hint : loopable ? 'Start and end look the same, so this animation loops.' : 'Start and end differ, so it cannot loop seamlessly.'}
                            className={`gen-chip ${selected ? 'selected' : ''}`}
                            onClick={() => onChange({ ...playback, behavior: b.value }, preset)}>
                            <span className="material-symbols-rounded">{selected ? 'check' : b.symbol}</span>
                            {b.label}
                        </button>
                    );
                })}
            </div>
            {playback.behavior === 'loop' && (
                <div className="gen-segmented gen-segmented-sm" role="radiogroup" aria-label="Repeat">
                    {([['forever', 'Forever'], ['tap', 'On each tap']] as [LoopRepeat, string][]).map(([v, l]) => (
                        <button key={v} role="radio" aria-checked={playback.repeat === v}
                            className={playback.repeat === v ? 'selected' : ''}
                            onClick={() => onChange({ ...playback, repeat: v })}>
                            {playback.repeat === v && <span className="material-symbols-rounded">check</span>}
                            {l}
                        </button>
                    ))}
                </div>
            )}
            <p className="gen-hint">
                {info.hint}
                {allowed.length < BEHAVIORS.filter(b => allowed.includes(b.value) || presets?.[b.value]).length
                    ? ' Other behaviors adjust the parameters to fit.'
                    : !loopable ? ' Loop is off because the first and last frames differ.'
                        : ' Reverse and State are off because the first and last frames match.'}
            </p>
        </div>
    );
}

function StyleControls({ style, fill, onStyle, onFill }: {
    style: SymbolStyle; fill: boolean; onStyle: (s: SymbolStyle) => void; onFill: (f: boolean) => void;
}) {
    return (
        <div className="gen-style-controls">
            <div className="gen-segmented" role="radiogroup" aria-label="Icon style">
                {STYLES.map(s => (
                    <button key={s.value} role="radio" aria-checked={style === s.value}
                        className={style === s.value ? 'selected' : ''} onClick={() => onStyle(s.value)}>
                        {style === s.value && <span className="material-symbols-rounded">check</span>}
                        {s.label}
                    </button>
                ))}
            </div>
            <button className={`gen-chip ${fill ? 'selected' : ''}`} onClick={() => onFill(!fill)} aria-pressed={fill}>
                <span className="material-symbols-rounded" style={{ fontVariationSettings: `'FILL' ${fill ? 1 : 0}` }}>format_color_fill</span>
                Fill
            </button>
        </div>
    );
}

function ParamField({ def, value, onChange }: { def: ParamDef; value: number | string; onChange: (v: number | string) => void }) {
    if (def.type === 'select') {
        return (
            <div className="gen-field">
                <label htmlFor={`gen-${def.key}`}>{def.label}</label>
                <select id={`gen-${def.key}`} className="gen-select" value={String(value)} onChange={e => onChange(e.target.value)}>
                    {def.options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
            </div>
        );
    }
    const n = Number(value);
    return (
        <div className="gen-field">
            <label htmlFor={`gen-${def.key}`}>
                {def.label}
                <span className="gen-field-value">{Number.isInteger(def.step) ? n : n.toFixed(2)}{def.unit ? ` ${def.unit}` : ''}</span>
            </label>
            <input id={`gen-${def.key}`} className="gen-slider" type="range"
                min={def.min} max={def.max} step={def.step} value={n}
                onChange={e => onChange(Number(e.target.value))} />
        </div>
    );
}

function MatchNote({ score, name }: { score: number; name: string }) {
    const base = name.endsWith('_off') ? name.slice(0, -4) : name;
    return score <= SLASH_MATCH_LIMIT ? (
        <p className="gen-note ok">
            <span className="material-symbols-rounded">verified</span>
            Lands exactly on <code>{base}_off</code>.
        </p>
    ) : (
        <p className="gen-note warn">
            <span className="material-symbols-rounded">info</span>
            Google draws <code>{base}_off</code> differently from {base} + a slash, so the end state is approximate.
        </p>
    );
}
