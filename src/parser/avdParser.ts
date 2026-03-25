import type {
    VectorDrawable, VNode, VGroup, VPath, VClipPath,
    AnimatedVectorDrawable, TargetAnimation, ObjectAnimatorModel, Keyframe,
} from './types';

// ─── Main entry ───

export function parseAvdXml(
    xmlString: string,
    externalFiles?: Record<string, string>,
    consumedFiles?: Set<string>,
): AnimatedVectorDrawable {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlString, 'text/xml');
    const root = doc.documentElement;

    if (root.tagName === 'animated-vector') {
        return parseAnimatedVector(root, externalFiles, consumedFiles);
    }
    if (root.tagName === 'vector') {
        const drawable = parseVector(root);
        return { drawable, animations: [], totalDuration: 0 };
    }
    throw new Error(`Unknown root element: ${root.tagName}`);
}

// ─── Resolve external @drawable reference ───

function resolveExternalRef(
    ref: string,
    externalFiles?: Record<string, string>,
    consumedFiles?: Set<string>,
): string | null {
    if (!externalFiles || !ref) return null;
    // Strip @drawable/ or @drawable/$ prefix
    const name = ref.replace(/^@drawable\/\$*/, '');
    // Try exact name, then name + .xml
    const key = Object.keys(externalFiles).find(
        k => k === name || k === `${name}.xml` ||
             k.replace('.xml', '') === name ||
             k.replace('.xml', '').replace(/\$+/g, '') === name.replace(/\$+/g, '')
    );
    if (key) {
        consumedFiles?.add(key);
        return externalFiles[key];
    }
    return null;
}

// ─── <animated-vector> ───

function parseAnimatedVector(
    el: Element,
    externalFiles?: Record<string, string>,
    consumedFiles?: Set<string>,
): AnimatedVectorDrawable {
    let drawable: VectorDrawable | null = null;
    const animations: TargetAnimation[] = [];
    const domParser = new DOMParser();

    // Check for @drawable attribute on the root animated-vector element
    const drawableRef = el.getAttribute('android:drawable') ||
        el.getAttributeNS('http://schemas.android.com/apk/res/android', 'drawable');
    if (drawableRef && drawableRef.startsWith('@drawable/')) {
        const extContent = resolveExternalRef(drawableRef, externalFiles, consumedFiles);
        if (extContent) {
            const extDoc = domParser.parseFromString(extContent, 'text/xml');
            const vectorEl = extDoc.querySelector('vector');
            if (vectorEl) drawable = parseVector(vectorEl);
        }
    }

    // Check for inline <aapt:attr name="android:drawable"> and <target> children
    for (const child of Array.from(el.children)) {
        if (child.tagName === 'aapt:attr' && attr(child, 'name') === 'android:drawable') {
            const vectorEl = child.querySelector('vector');
            if (vectorEl) drawable = parseVector(vectorEl);
        }
        if (child.tagName === 'target') {
            const targetName = attr(child, 'android:name') || '';
            let animators: ObjectAnimatorModel[] = [];

            // Check for inline aapt:attr animation
            const hasInline = Array.from(child.children).some(
                c => c.tagName === 'aapt:attr' && attr(c, 'name') === 'android:animation'
            );

            if (hasInline) {
                animators = parseTargetAnimators(child);
            } else {
                // Try resolving external animation reference
                const animRef = attr(child, 'android:animation') || '';
                if (animRef.startsWith('@drawable/')) {
                    const extContent = resolveExternalRef(animRef, externalFiles, consumedFiles);
                    if (extContent) {
                        const extDoc = domParser.parseFromString(extContent, 'text/xml');
                        const animRoot = extDoc.documentElement;
                        animators.push(...parseAnimatorElement(animRoot));
                    }
                }
            }

            if (animators.length > 0) {
                animations.push({ targetName, animators });
            }
        }
    }

    if (!drawable) {
        drawable = { width: 24, height: 24, viewportWidth: 24, viewportHeight: 24, children: [] };
    }

    const totalDuration = computeTotalDuration(animations);
    return { drawable, animations, totalDuration };
}

function parseTargetAnimators(targetEl: Element): ObjectAnimatorModel[] {
    const animators: ObjectAnimatorModel[] = [];

    for (const child of Array.from(targetEl.children)) {
        if (child.tagName === 'aapt:attr' && attr(child, 'name') === 'android:animation') {
            // Inline animation definition
            for (const animChild of Array.from(child.children)) {
                animators.push(...parseAnimatorElement(animChild));
            }
        }
    }

    return animators;
}

function parseAnimatorElement(el: Element): ObjectAnimatorModel[] {
    if (el.tagName === 'objectAnimator') {
        return [parseObjectAnimator(el)];
    }
    if (el.tagName === 'set') {
        const results: ObjectAnimatorModel[] = [];
        const ordering = (attr(el, 'android:ordering') || 'together') as 'together' | 'sequentially';
        let accumulatedOffset = 0;

        for (const child of Array.from(el.children)) {
            const childAnimators = parseAnimatorElement(child);
            for (const a of childAnimators) {
                if (ordering === 'sequentially') {
                    a.startOffset += accumulatedOffset;
                }
                results.push(a);
            }
            if (ordering === 'sequentially') {
                const maxDur = childAnimators.reduce((m, a) => Math.max(m, a.duration + a.startOffset), 0);
                accumulatedOffset = maxDur;
            }
        }
        return results;
    }
    return [];
}

function parseObjectAnimator(el: Element): ObjectAnimatorModel {
    const propertyName = attr(el, 'android:propertyName') || '';
    const valueFrom = attr(el, 'android:valueFrom') || '';
    const valueTo = attr(el, 'android:valueTo') || '';
    const duration = numAttr(el, 'android:duration', 300);
    const startOffset = numAttr(el, 'android:startOffset', 0);
    const repeatCount = numAttr(el, 'android:repeatCount', 0);
    const repeatModeStr = attr(el, 'android:repeatMode') || 'restart';
    const repeatMode = repeatModeStr === '2' || repeatModeStr === 'reverse' ? 'reverse' : 'restart';
    const interpolatorStr = attr(el, 'android:interpolator') || 'linear';
    const valueTypeStr = attr(el, 'android:valueType') || '';

    let valueType = guessValueType(propertyName, valueFrom, valueTo, valueTypeStr);

    // Parse keyframes (propertyValuesHolder)
    const keyframes = parseKeyframes(el);

    return {
        propertyName,
        valueFrom: keyframes.length > 0 ? keyframes[0].value : valueFrom,
        valueTo: keyframes.length > 0 ? keyframes[keyframes.length - 1].value : valueTo,
        duration,
        startOffset,
        repeatCount,
        repeatMode,
        interpolator: normalizeInterpolator(interpolatorStr),
        valueType,
        keyframes: keyframes.length > 0 ? keyframes : undefined,
    };
}

function parseKeyframes(el: Element): Keyframe[] {
    const keyframes: Keyframe[] = [];
    const pvhElements = el.querySelectorAll('propertyValuesHolder');

    // Also check for child <aapt:attr> containing propertyValuesHolder
    for (const child of Array.from(el.children)) {
        if (child.tagName === 'aapt:attr') {
            const pvh = child.querySelectorAll('propertyValuesHolder');
            for (const p of Array.from(pvh)) {
                const kfElements = p.querySelectorAll('keyframe');
                for (const kf of Array.from(kfElements)) {
                    keyframes.push({
                        fraction: parseFloat(attr(kf, 'android:fraction') || '0'),
                        value: attr(kf, 'android:value') || '',
                        interpolator: attr(kf, 'android:interpolator') || undefined,
                    });
                }
            }
        }
    }

    for (const pvh of Array.from(pvhElements)) {
        const kfElements = pvh.querySelectorAll('keyframe');
        for (const kf of Array.from(kfElements)) {
            keyframes.push({
                fraction: parseFloat(attr(kf, 'android:fraction') || '0'),
                value: attr(kf, 'android:value') || '',
                interpolator: attr(kf, 'android:interpolator') || undefined,
            });
        }
    }

    return keyframes;
}

// ─── <vector> ───

function parseVector(el: Element): VectorDrawable {
    return {
        name: attr(el, 'android:name') || undefined,
        width: parseDp(attr(el, 'android:width') || '24dp'),
        height: parseDp(attr(el, 'android:height') || '24dp'),
        viewportWidth: numAttr(el, 'android:viewportWidth', 24),
        viewportHeight: numAttr(el, 'android:viewportHeight', 24),
        alpha: numAttr(el, 'android:alpha', 1),
        children: parseChildren(el),
    };
}

function parseChildren(parent: Element): VNode[] {
    const children: VNode[] = [];
    for (const child of Array.from(parent.children)) {
        if (child.tagName === 'group') {
            children.push(parseGroup(child));
        } else if (child.tagName === 'path') {
            children.push(parsePath(child));
        } else if (child.tagName === 'clip-path') {
            children.push(parseClipPath(child));
        }
    }
    return children;
}

function parseGroup(el: Element): VGroup {
    return {
        type: 'group',
        name: attr(el, 'android:name') || '',
        translateX: numAttr(el, 'android:translateX', 0),
        translateY: numAttr(el, 'android:translateY', 0),
        scaleX: numAttr(el, 'android:scaleX', 1),
        scaleY: numAttr(el, 'android:scaleY', 1),
        rotation: numAttr(el, 'android:rotation', 0),
        pivotX: numAttr(el, 'android:pivotX', 0),
        pivotY: numAttr(el, 'android:pivotY', 0),
        children: parseChildren(el),
    };
}

function parsePath(el: Element): VPath {
    return {
        type: 'path',
        name: attr(el, 'android:name') || '',
        pathData: attr(el, 'android:pathData') || '',
        fillColor: parseColor(attr(el, 'android:fillColor') || ''),
        strokeColor: parseColor(attr(el, 'android:strokeColor') || ''),
        strokeWidth: numAttr(el, 'android:strokeWidth', 0),
        fillAlpha: numAttr(el, 'android:fillAlpha', 1),
        strokeAlpha: numAttr(el, 'android:strokeAlpha', 1),
        strokeLineCap: attr(el, 'android:strokeLineCap') || 'butt',
        strokeLineJoin: attr(el, 'android:strokeLineJoin') || 'miter',
        strokeMiterLimit: numAttr(el, 'android:strokeMiterLimit', 4),
        trimPathStart: numAttr(el, 'android:trimPathStart', 0),
        trimPathEnd: numAttr(el, 'android:trimPathEnd', 1),
        trimPathOffset: numAttr(el, 'android:trimPathOffset', 0),
        fillType: attr(el, 'android:fillType') || 'nonZero',
    };
}

function parseClipPath(el: Element): VClipPath {
    return {
        type: 'clip-path',
        name: attr(el, 'android:name') || '',
        pathData: attr(el, 'android:pathData') || '',
    };
}

// ─── Helpers ───

function attr(el: Element, name: string): string | null {
    // Try with namespace prefix first, then without
    const val = el.getAttribute(name);
    if (val !== null) return val;
    // Try android namespace
    const localName = name.replace('android:', '');
    return el.getAttributeNS('http://schemas.android.com/apk/res/android', localName);
}

function numAttr(el: Element, name: string, fallback: number): number {
    const val = attr(el, name);
    if (val === null) return fallback;
    const num = parseFloat(val);
    return isNaN(num) ? fallback : num;
}

function parseDp(value: string): number {
    return parseFloat(value.replace('dp', '').replace('dip', ''));
}

export function parseColor(value: string): string {
    if (!value) return '';
    value = value.trim();
    if (value.startsWith('#')) {
        // Android colors: #AARRGGBB or #RRGGBB or #ARGB or #RGB
        if (value.length === 9) {
            // #AARRGGBB → #RRGGBBAA
            const a = value.slice(1, 3);
            const rgb = value.slice(3);
            return `#${rgb}${a}`;
        }
        if (value.length === 5) {
            // #ARGB → #RGBA
            const a = value[1];
            const rgb = value.slice(2);
            return `#${rgb}${a}`;
        }
        return value;
    }
    return value;
}

function guessValueType(
    propertyName: string, valueFrom: string, valueTo: string, explicit: string
): ObjectAnimatorModel['valueType'] {
    if (explicit === 'pathType') return 'pathType';
    if (explicit === 'colorType') return 'colorType';
    if (explicit === 'intType') return 'intType';

    if (propertyName === 'pathData') return 'pathType';
    if (propertyName.toLowerCase().includes('color') || propertyName.toLowerCase().includes('tint')) {
        return 'colorType';
    }
    if ((valueFrom && valueFrom.startsWith('#')) || (valueTo && valueTo.startsWith('#'))) {
        return 'colorType';
    }
    return 'floatType';
}

function normalizeInterpolator(raw: string): string {
    if (!raw || raw === 'linear') return 'linear';
    // Strip @android:interpolator/ or @android:anim/
    const cleaned = raw
        .replace('@android:interpolator/', '')
        .replace('@android:anim/', '')
        .replace(/@.*\//, '');
    return cleaned;
}

function computeTotalDuration(animations: TargetAnimation[]): number {
    let max = 0;
    for (const ta of animations) {
        for (const a of ta.animators) {
            const effectiveRepeat = a.repeatCount === -1 ? 1 : a.repeatCount + 1;
            const d = a.startOffset + a.duration * effectiveRepeat;
            if (d > max) max = d;
        }
    }
    return max || 1000; // default 1s if no animations
}
