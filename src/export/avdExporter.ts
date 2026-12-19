import type { AnimatedVectorDrawable, VectorDrawable, VNode, VGroup, VPath, ColorOverrides } from '../parser/types';

/**
 * Export the AnimatedVectorDrawable back to Android AVD XML format,
 * applying any color overrides.
 */
export function exportAvdXml(
    avd: AnimatedVectorDrawable,
    colorOverrides?: ColorOverrides,
    options: { sizeDp?: number; tintColor?: string } = {},
): string {
    const lines: string[] = [];
    const drawable = avd.drawable;

    // If there are animations, wrap in <animated-vector>
    const hasAnimations = avd.animations.length > 0;

    if (hasAnimations) {
        lines.push('<animated-vector');
        lines.push('    xmlns:android="http://schemas.android.com/apk/res/android"');
        lines.push('    xmlns:aapt="http://schemas.android.com/aapt">');
        lines.push('');
        lines.push('    <aapt:attr name="android:drawable">');
        writeVector(lines, drawable, colorOverrides, options, '        ', false);
        lines.push('    </aapt:attr>');
        lines.push('');

        // Write animation targets
        for (const targetAnim of avd.animations) {
            lines.push(`    <target android:name="${targetAnim.targetName}">`);
            lines.push('        <aapt:attr name="android:animation">');

            if (targetAnim.animators.length === 1) {
                writeObjectAnimator(lines, targetAnim.animators[0], '            ');
            } else {
                lines.push('            <set>');
                for (const anim of targetAnim.animators) {
                    writeObjectAnimator(lines, anim, '                ');
                }
                lines.push('            </set>');
            }

            lines.push('        </aapt:attr>');
            lines.push('    </target>');
            lines.push('');
        }

        lines.push('</animated-vector>');
    } else {
        writeVector(lines, drawable, colorOverrides, options, '', true);
    }

    return lines.join('\n');
}

function writeVector(
    lines: string[],
    drawable: VectorDrawable,
    colorOverrides: ColorOverrides | undefined,
    options: { sizeDp?: number; tintColor?: string },
    indent: string,
    withNamespace: boolean,
) {
    lines.push(`${indent}<vector`);
    if (withNamespace) {
        lines.push(`${indent}    xmlns:android="http://schemas.android.com/apk/res/android"`);
    }
    if (drawable.name) {
        lines.push(`${indent}    android:name="${drawable.name}"`);
    }
    const outSize = options.sizeDp ?? drawable.width;
    lines.push(`${indent}    android:width="${outSize}dp"`);
    lines.push(`${indent}    android:height="${outSize}dp"`);
    lines.push(`${indent}    android:viewportWidth="${drawable.viewportWidth}"`);
    if (drawable.alpha !== undefined && drawable.alpha !== 1) {
        lines.push(`${indent}    android:viewportHeight="${drawable.viewportHeight}"`);
        lines.push(`${indent}    android:alpha="${drawable.alpha}">`);
    } else {
        lines.push(`${indent}    android:viewportHeight="${drawable.viewportHeight}">`);
    }

    writeChildren(lines, drawable.children, colorOverrides, options, indent + '    ');

    lines.push(`${indent}</vector>`);
}

function writeChildren(
    lines: string[],
    children: VNode[],
    colorOverrides: ColorOverrides | undefined,
    options: { sizeDp?: number; tintColor?: string },
    indent: string,
) {
    for (const child of children) {
        switch (child.type) {
            case 'group':
                writeGroup(lines, child, colorOverrides, options, indent);
                break;
            case 'path':
                writePath(lines, child, colorOverrides, options, indent);
                break;
            case 'clip-path':
                writeClipPath(lines, child, indent);
                break;
        }
    }
}

function writeGroup(
    lines: string[],
    group: VGroup,
    colorOverrides: ColorOverrides | undefined,
    options: { sizeDp?: number; tintColor?: string },
    indent: string,
) {
    let attrs = '';
    if (group.name) attrs += ` android:name="${group.name}"`;
    if (group.rotation !== 0) attrs += ` android:rotation="${group.rotation}"`;
    if (group.pivotX !== 0) attrs += ` android:pivotX="${group.pivotX}"`;
    if (group.pivotY !== 0) attrs += ` android:pivotY="${group.pivotY}"`;
    if (group.scaleX !== 1) attrs += ` android:scaleX="${group.scaleX}"`;
    if (group.scaleY !== 1) attrs += ` android:scaleY="${group.scaleY}"`;
    if (group.translateX !== 0) attrs += ` android:translateX="${group.translateX}"`;
    if (group.translateY !== 0) attrs += ` android:translateY="${group.translateY}"`;

    lines.push(`${indent}<group${attrs}>`);
    writeChildren(lines, group.children, colorOverrides, options, indent + '    ');
    lines.push(`${indent}</group>`);
}

function writePath(
    lines: string[],
    path: VPath,
    colorOverrides: ColorOverrides | undefined,
    options: { sizeDp?: number; tintColor?: string },
    indent: string,
) {
    let fillColor = path.fillColor;
    let strokeColor = path.strokeColor;

    if (colorOverrides && path.name) {
        const overrides = colorOverrides.get(path.name);
        if (overrides) {
            if (overrides.fillColor) fillColor = overrides.fillColor;
            if (overrides.strokeColor) strokeColor = overrides.strokeColor;
        }
    }

    if (options.tintColor) {
        if (fillColor) fillColor = options.tintColor;
        if (strokeColor) strokeColor = options.tintColor;
    }

    // Convert web colors back to Android format if needed
    fillColor = toAndroidColor(fillColor);
    strokeColor = toAndroidColor(strokeColor);

    let attrs = '';
    if (path.name) attrs += `\n${indent}    android:name="${path.name}"`;
    attrs += `\n${indent}    android:pathData="${path.pathData}"`;
    if (fillColor) attrs += `\n${indent}    android:fillColor="${fillColor}"`;
    if (strokeColor) attrs += `\n${indent}    android:strokeColor="${strokeColor}"`;
    if (path.strokeWidth > 0) attrs += `\n${indent}    android:strokeWidth="${path.strokeWidth}"`;
    if (path.fillAlpha !== 1) attrs += `\n${indent}    android:fillAlpha="${path.fillAlpha}"`;
    if (path.strokeAlpha !== 1) attrs += `\n${indent}    android:strokeAlpha="${path.strokeAlpha}"`;
    if (path.strokeLineCap !== 'butt') attrs += `\n${indent}    android:strokeLineCap="${path.strokeLineCap}"`;
    if (path.strokeLineJoin !== 'miter') attrs += `\n${indent}    android:strokeLineJoin="${path.strokeLineJoin}"`;
    if (path.trimPathStart !== 0) attrs += `\n${indent}    android:trimPathStart="${path.trimPathStart}"`;
    if (path.trimPathEnd !== 1) attrs += `\n${indent}    android:trimPathEnd="${path.trimPathEnd}"`;

    lines.push(`${indent}<path${attrs} />`);
}

function writeClipPath(lines: string[], clipPath: { name: string; pathData: string }, indent: string) {
    lines.push(`${indent}<clip-path`);
    if (clipPath.name) lines.push(`${indent}    android:name="${clipPath.name}"`);
    lines.push(`${indent}    android:pathData="${clipPath.pathData}" />`);
}

function writeObjectAnimator(
    lines: string[],
    anim: { propertyName: string; valueFrom: string; valueTo: string; duration: number; startOffset: number; interpolator: string; valueType: string; repeatCount: number; repeatMode: string },
    indent: string,
) {
    let attrs = '';
    attrs += `\n${indent}    android:propertyName="${anim.propertyName}"`;
    if (anim.valueFrom) attrs += `\n${indent}    android:valueFrom="${anim.valueFrom}"`;
    if (anim.valueTo) attrs += `\n${indent}    android:valueTo="${anim.valueTo}"`;
    attrs += `\n${indent}    android:duration="${anim.duration}"`;
    if (anim.startOffset > 0) attrs += `\n${indent}    android:startOffset="${anim.startOffset}"`;
    if (anim.valueType === 'pathType') attrs += `\n${indent}    android:valueType="pathType"`;
    if (anim.valueType === 'floatType') attrs += `\n${indent}    android:valueType="floatType"`;
    if (anim.interpolator && anim.interpolator !== 'linear') {
        attrs += `\n${indent}    android:interpolator="${toAndroidInterpolatorRef(anim.interpolator)}"`;
    }
    if (anim.repeatCount !== 0) {
        attrs += `\n${indent}    android:repeatCount="${anim.repeatCount === -1 ? 'infinite' : anim.repeatCount}"`;
    }
    if (anim.repeatMode === 'reverse') {
        attrs += `\n${indent}    android:repeatMode="reverse"`;
    }

    lines.push(`${indent}<objectAnimator${attrs} />`);
}

/**
 * Map normalized interpolator names back to their full Android resource refs.
 * Some use @android:anim/ prefix (legacy), most use @android:interpolator/.
 */
const ANIM_NS_INTERPOLATORS: Record<string, string> = {
    'accelerate_decelerate_interpolator': '@android:anim/accelerate_decelerate_interpolator',
    'accelerate_interpolator': '@android:anim/accelerate_interpolator',
    'decelerate_interpolator': '@android:anim/decelerate_interpolator',
    'anticipate_interpolator': '@android:anim/anticipate_interpolator',
    'overshoot_interpolator': '@android:anim/overshoot_interpolator',
    'anticipate_overshoot_interpolator': '@android:anim/anticipate_overshoot_interpolator',
    'bounce_interpolator': '@android:anim/bounce_interpolator',
    'cycle_interpolator': '@android:anim/cycle_interpolator',
    'linear_interpolator': '@android:anim/linear_interpolator',
};

function toAndroidInterpolatorRef(name: string): string {
    // Check if already a full ref
    if (name.startsWith('@android:')) return name;

    // Check if it's a legacy @android:anim/ interpolator (with _interpolator suffix)
    if (ANIM_NS_INTERPOLATORS[name]) return ANIM_NS_INTERPOLATORS[name];

    // Try adding _interpolator suffix
    const withSuffix = name + '_interpolator';
    if (ANIM_NS_INTERPOLATORS[withSuffix]) return ANIM_NS_INTERPOLATORS[withSuffix];

    // Default: use @android:interpolator/ prefix
    return `@android:interpolator/${name}`;
}

function toAndroidColor(color: string): string {
    if (!color) return '';
    // Our parser converted #AARRGGBB → #RRGGBBAA, reverse it
    if (color.startsWith('#') && color.length === 9) {
        const rgb = color.slice(1, 7);
        const a = color.slice(7, 9);
        if (a !== 'ff') {
            return `#${a}${rgb}`;
        }
        return `#${rgb}`;
    }
    return color;
}
