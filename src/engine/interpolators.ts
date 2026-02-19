/**
 * Cubic-bezier interpolator.
 * Given control points (x1, y1, x2, y2), returns a function t → easedT.
 */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): (t: number) => number {
    // Newton-Raphson method to find t for a given x
    return (x: number) => {
        if (x <= 0) return 0;
        if (x >= 1) return 1;

        let t = x; // initial guess
        for (let i = 0; i < 8; i++) {
            const currentX = sampleCurveX(t, x1, x2);
            const dx = sampleCurveDerivativeX(t, x1, x2);
            if (Math.abs(dx) < 1e-7) break;
            t -= (currentX - x) / dx;
            t = Math.max(0, Math.min(1, t));
        }

        return sampleCurveY(t, y1, y2);
    };
}

function sampleCurveX(t: number, x1: number, x2: number): number {
    return ((1 - 3 * x2 + 3 * x1) * t + (3 * x2 - 6 * x1)) * t * t + 3 * x1 * t;
    // Expanded: ((1-3x2+3x1)*t^3 + (3x2-6x1)*t^2 + 3x1*t)
}

function sampleCurveY(t: number, y1: number, y2: number): number {
    return ((1 - 3 * y2 + 3 * y1) * t + (3 * y2 - 6 * y1)) * t * t + 3 * y1 * t;
}

function sampleCurveDerivativeX(t: number, x1: number, x2: number): number {
    return (3 * (1 - 3 * x2 + 3 * x1)) * t * t + (2 * (3 * x2 - 6 * x1)) * t + 3 * x1;
}

// ─── Predefined Android interpolators ───

const ANDROID_INTERPOLATORS: Record<string, (t: number) => number> = {
    'linear': (t) => t,
    'fast_out_slow_in': cubicBezier(0.4, 0, 0.2, 1),
    'fast_out_linear_in': cubicBezier(0.4, 0, 1, 1),
    'linear_out_slow_in': cubicBezier(0, 0, 0.2, 1),
    'accelerate_decelerate': cubicBezier(0.42, 0, 0.58, 1),
    'accelerate_decelerate_interpolator': cubicBezier(0.42, 0, 0.58, 1),
    'accelerate': cubicBezier(0.4, 0.05, 0.8, 0.7),
    'accelerate_interpolator': cubicBezier(0.4, 0.05, 0.8, 0.7),
    'decelerate': cubicBezier(0.0, 0.0, 0.2, 1),
    'decelerate_interpolator': cubicBezier(0.0, 0.0, 0.2, 1),
    'anticipate_overshoot': cubicBezier(0.42, -0.15, 0.58, 1.15),
    'anticipate_overshoot_interpolator': cubicBezier(0.42, -0.15, 0.58, 1.15),
    'overshoot': cubicBezier(0.17, 0.67, 0.32, 1.25),
    'overshoot_interpolator': cubicBezier(0.17, 0.67, 0.32, 1.25),
};

export function getInterpolator(name: string): (t: number) => number {
    if (!name || name === 'linear') return ANDROID_INTERPOLATORS['linear'];

    // Check direct match
    if (ANDROID_INTERPOLATORS[name]) return ANDROID_INTERPOLATORS[name];

    // Strip common prefixes
    const cleaned = name
        .replace(/@android:interpolator\//, '')
        .replace(/@android:anim\//, '')
        .replace(/@.*\//, '');

    if (ANDROID_INTERPOLATORS[cleaned]) return ANDROID_INTERPOLATORS[cleaned];

    // Default to linear
    return ANDROID_INTERPOLATORS['linear'];
}
