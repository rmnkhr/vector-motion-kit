// ─── Core Vector Drawable Model ───

export interface VectorDrawable {
    name?: string;
    width: number;
    height: number;
    viewportWidth: number;
    viewportHeight: number;
    alpha?: number;
    /** ShapeShifter's editor background (vectorLayer.canvasColor); not part of the drawable. */
    canvasColor?: string;
    children: VNode[];
}

export type VNode = VGroup | VPath | VClipPath;

export interface VGroup {
    type: 'group';
    name: string;
    translateX: number;
    translateY: number;
    scaleX: number;
    scaleY: number;
    rotation: number;
    pivotX: number;
    pivotY: number;
    children: VNode[];
}

export interface VPath {
    type: 'path';
    name: string;
    pathData: string;
    fillColor: string;
    strokeColor: string;
    strokeWidth: number;
    fillAlpha: number;
    strokeAlpha: number;
    strokeLineCap: string;
    strokeLineJoin: string;
    strokeMiterLimit: number;
    trimPathStart: number;
    trimPathEnd: number;
    trimPathOffset: number;
    fillType: string;
}

export interface VClipPath {
    type: 'clip-path';
    name: string;
    pathData: string;
}

// ─── Animation Model ───

export interface AnimatedVectorDrawable {
    drawable: VectorDrawable;
    animations: TargetAnimation[];
    totalDuration: number;
}

export interface TargetAnimation {
    targetName: string;
    animators: ObjectAnimatorModel[];
}

export interface ObjectAnimatorModel {
    propertyName: string;
    valueFrom: string;
    valueTo: string;
    duration: number;
    startOffset: number;
    repeatCount: number; // -1 = infinite
    repeatMode: 'restart' | 'reverse';
    interpolator: string;
    valueType: 'floatType' | 'intType' | 'colorType' | 'pathType';
    // For <set> containing sequential/together animators
    ordering?: 'together' | 'sequentially';
    keyframes?: Keyframe[];
}

export interface Keyframe {
    fraction: number;
    value: string;
    interpolator?: string;
}

// ─── Path Commands ───

export interface PathCommand {
    command: string; // M, L, C, Q, A, Z, etc.
    args: number[];
}

// ─── Color Overrides ───

export type ColorOverrides = Map<string, { fillColor?: string; strokeColor?: string }>;
