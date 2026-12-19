/**
 * Android bundle for a generated icon: AVD XML (plus reverse + animated-selector
 * for on/off icons), the .shapeshifter sources, a manifest and usage code that
 * matches the chosen behavior.
 */
import { exportAvdXml } from '../export/avdExporter';
import type { Playback, ShapeShifterDoc } from './recipes';
import { docToAvd, reverseDoc } from './playback';
import { zip } from './zip';

export interface BundleInput {
    doc: ShapeShifterDoc;
    /** Resource name; defaults to the document's root layer name. */
    name?: string;
    playback: Playback;
    loopable: boolean;
    endpointDiff: number;
    /** Named start and end states, e.g. mic → mic_off. */
    states?: { start: string; end: string } | null;
    /** Extra manifest fields (source icon, style, recipe…). */
    meta?: Record<string, unknown>;
}

export interface BundleFile { path: string; content: string }

const resName = (s: string) => s.toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/^(\d)/, '_$1');
const toCamel = (s: string) => s.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase()).replace(/^[a-z]/, c => c.toUpperCase());

/** Names for the forward animation, its reverse and the toggle selector. */
export function bundleNames(name: string) {
    const base = resName(name);
    const m = base.match(/^(.*)_to_(on|off)$/);
    const stem = m ? m[1] : base;
    const reverse = m ? `${stem}_to_${m[2] === 'off' ? 'on' : 'off'}` : `${base}_reverse`;
    return { base, stem, reverse };
}

export function buildBundle(input: BundleInput): { name: string; files: BundleFile[]; manifest: object } {
    const { doc, playback, loopable, endpointDiff, meta } = input;
    const { base, stem, reverse } = bundleNames(input.name ?? String(doc.layers.vectorLayer.name));
    const xml = (d: ShapeShifterDoc) =>
        '<?xml version="1.0" encoding="utf-8"?>\n' + exportAvdXml(docToAvd(d), new Map(), { sizeDp: 24, tintColor: '#000000' }) + '\n';
    const duration = doc.timeline.animation.duration;

    const files: BundleFile[] = [
        { path: `res/drawable/avd_${base}.xml`, content: xml(doc) },
        { path: `shapeshifter/${base}.shapeshifter`, content: JSON.stringify(doc, null, 2) },
    ];
    const isToggle = playback.behavior === 'reverse';
    if (isToggle) {
        const rev = reverseDoc(doc, reverse);
        files.push(
            { path: `res/drawable/avd_${reverse}.xml`, content: xml(rev) },
            { path: `res/drawable/ic_${stem}_toggle.xml`, content: selectorXml(stem, base, reverse) },
            { path: `shapeshifter/${reverse}.shapeshifter`, content: JSON.stringify(rev, null, 2) },
        );
    }

    const slashStates = input.states ?? null;

    const manifest = {
        schema: 'vector-motion-kit/icon@1',
        name: base,
        sizeDp: 24,
        ...meta,
        behavior: playback.behavior,
        repeat: playback.behavior === 'loop' ? playback.repeat : null,
        loopable,
        endpointDiffPercent: Math.round(endpointDiff * 10) / 10,
        reversible: true,
        durationMs: duration,
        states: slashStates ?? (isToggle || playback.behavior === 'state' ? { start: 'start', end: 'end' } : null),
        files: {
            forward: `res/drawable/avd_${base}.xml`,
            reverse: isToggle ? `res/drawable/avd_${reverse}.xml` : null,
            selector: isToggle ? `res/drawable/ic_${stem}_toggle.xml` : null,
            shapeshifter: files.filter(f => f.path.endsWith('.shapeshifter')).map(f => f.path),
        },
    };

    files.push(
        { path: 'manifest.json', content: JSON.stringify(manifest, null, 2) + '\n' },
        { path: 'README.md', content: readme({ base, stem, reverse, duration, playback, slashStates }) },
    );
    return { name: base, files, manifest };
}

export function downloadBundle(input: BundleInput) {
    const { name, files } = buildBundle(input);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(zip(files.map(f => ({ path: `${name}/${f.path}`, content: f.content }))));
    a.download = `${name}_android.zip`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function selectorXml(stem: string, forward: string, reverse: string): string {
    return `<?xml version="1.0" encoding="utf-8"?>
<!-- ${stem}: start state by default, end state when the view is activated (view.isActivated = true). -->
<animated-selector xmlns:android="http://schemas.android.com/apk/res/android">
    <item
        android:id="@+id/${stem}_end"
        android:drawable="@drawable/avd_${reverse}"
        android:state_activated="true" />
    <item
        android:id="@+id/${stem}_start"
        android:drawable="@drawable/avd_${forward}" />

    <transition
        android:drawable="@drawable/avd_${forward}"
        android:fromId="@id/${stem}_start"
        android:toId="@id/${stem}_end" />
    <transition
        android:drawable="@drawable/avd_${reverse}"
        android:fromId="@id/${stem}_end"
        android:toId="@id/${stem}_start" />
</animated-selector>
`;
}

function readme(o: {
    base: string; stem: string; reverse: string; duration: number; playback: Playback;
    slashStates: { start: string; end: string } | null;
}): string {
    const { base, stem, reverse, duration, playback } = o;
    const fn = toCamel(stem);
    const res = `R.drawable.avd_${base}`;
    const head = `# ${base}\n\nGenerated by Vector Motion Kit. ${duration} ms. Copy \`res/\` into your module (\`app/src/main/res/\`).\nTint it like any icon: \`app:tint\` on ImageView, or \`tint\` on Compose \`Icon\`.\n\n`;

    if (playback.behavior === 'reverse') {
        const states = o.slashStates ? ` (${o.slashStates.start} ⇄ ${o.slashStates.end})` : '';
        return head + `## Behavior: Reverse${states}

Plays forward when turned on and backward when turned off.
Android's AnimatedVectorDrawable only plays forward, so the bundle has both directions
(\`avd_${base}\`, \`avd_${reverse}\`) and an animated-selector that picks the right one.

### Views

\`\`\`xml
<ImageView
    android:id="@+id/${stem}"
    android:layout_width="24dp"
    android:layout_height="24dp"
    android:src="@drawable/ic_${stem}_toggle"
    app:tint="?attr/colorOnSurface" />
\`\`\`

\`\`\`kotlin
binding.${toCamel(stem).replace(/^./, c => c.toLowerCase())}.setOnClickListener { it.isActivated = !it.isActivated }
\`\`\`

### Compose

Compose reverses the animation itself, so only \`avd_${base}\` is needed.

\`\`\`kotlin
@OptIn(ExperimentalAnimationGraphicsApi::class)
@Composable
fun ${fn}Toggle(checked: Boolean, onCheckedChange: (Boolean) -> Unit) {
    val image = AnimatedImageVector.animatedVectorResource(${res})
    IconToggleButton(checked = checked, onCheckedChange = onCheckedChange) {
        Icon(rememberAnimatedVectorPainter(image, atEnd = checked), contentDescription = null)
    }
}
\`\`\`
`;
    }

    if (playback.behavior === 'state') {
        return head + `## Behavior: State

A one-way change from state A to state B. Start it when the state changes.

### Views

\`\`\`kotlin
val avd = AnimatedVectorDrawableCompat.create(context, ${res})!!
imageView.setImageDrawable(avd)
// when the state changes:
avd.start()
\`\`\`

### Compose

\`\`\`kotlin
@OptIn(ExperimentalAnimationGraphicsApi::class)
@Composable
fun ${fn}Icon(reached: Boolean) {
    val image = AnimatedImageVector.animatedVectorResource(${res})
    Icon(rememberAnimatedVectorPainter(image, atEnd = reached), contentDescription = null)
}
\`\`\`
`;
    }

    const forever = playback.repeat === 'forever';
    return head + `## Behavior: Loop · ${forever ? 'forever' : 'on tap'}

The first and last frames match, so the animation ${forever ? 'repeats seamlessly' : 'replays cleanly on every tap'}.

### Views

\`\`\`kotlin
val avd = AnimatedVectorDrawableCompat.create(context, ${res})!!
imageView.setImageDrawable(avd)
${forever ? `avd.registerAnimationCallback(object : Animatable2Compat.AnimationCallback() {
    override fun onAnimationEnd(drawable: Drawable?) { imageView.post { avd.start() } }
})
avd.start()
// stop with: avd.clearAnimationCallbacks(); avd.stop()` : `imageView.setOnClickListener { avd.stop(); avd.start() }`}
\`\`\`

### Compose

\`\`\`kotlin
@OptIn(ExperimentalAnimationGraphicsApi::class)
@Composable
fun ${fn}Icon(${forever ? 'running: Boolean = true' : 'onClick: () -> Unit'}) {
    val image = AnimatedImageVector.animatedVectorResource(${res})
    var cycle by remember { mutableIntStateOf(0) }
${forever ? `    LaunchedEffect(running, cycle) {
        if (running) { delay(${duration}L); cycle++ }
    }
    key(cycle) {
        var atEnd by remember { mutableStateOf(false) }
        LaunchedEffect(Unit) { atEnd = running }
        Icon(rememberAnimatedVectorPainter(image, atEnd), contentDescription = null)
    }` : `    IconButton(onClick = { cycle++; onClick() }) {
        key(cycle) {
            var atEnd by remember { mutableStateOf(false) }
            LaunchedEffect(Unit) { atEnd = cycle > 0 }
            Icon(rememberAnimatedVectorPainter(image, atEnd), contentDescription = null)
        }
    }`}
}
\`\`\`
`;
}
