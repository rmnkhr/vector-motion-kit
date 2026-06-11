// ─── WebGL mesh-gradient renderer (bicubic patch mesh) ─────────────────────
//
// This matches Android's MeshGradientPainter with `hasBicubicColor = true`.
//
// The control grid is tessellated on the CPU into a fine triangle lattice. Each
// lattice vertex's POSITION and COLOR are sampled with Catmull-Rom interpolation
// over the control points (see samplePos / sampleColorRGB), giving the same
// smooth bicubic surface and color blend Android produces. The GPU then linearly
// interpolates color across each tiny triangle, which — at this density — reads
// as a continuous bicubic field.
//
// A decorative dot lattice is drawn afterwards as gl.POINTS, riding the same
// smooth surface so the dots sit exactly on the gradient they describe.

import { samplePos, sampleColorRGB, type MeshGrid } from './meshGradientMath';

// Subdivisions per patch edge. Higher = smoother, more triangles. 12 keeps the
// index count for the max 8×8 grid comfortably within WebGL1's 16-bit limit.
const SUBDIV = 12;

// ── Shaders ──────────────────────────────────────────────────────────────────

const MESH_VERT = `
attribute vec2 a_pos;   // normalized 0..1, y-down
attribute vec3 a_col;   // 0..1 rgb
varying vec3 v_col;
void main() {
    v_col = a_col;
    vec2 clip = a_pos * 2.0 - 1.0;
    clip.y = -clip.y;
    gl_Position = vec4(clip, 0.0, 1.0);
}`;

const MESH_FRAG = `
precision mediump float;
varying vec3 v_col;
void main() {
    gl_FragColor = vec4(v_col, 1.0);
}`;

const DOT_VERT = `
attribute vec2 a_position;   // normalized 0..1
uniform float u_pointSize;   // DPR-scaled px diameter
void main() {
    vec2 clip = a_position * 2.0 - 1.0;
    clip.y = -clip.y;
    gl_Position = vec4(clip, 0.0, 1.0);
    gl_PointSize = u_pointSize;
}`;

// Round, anti-aliased, premultiplied translucent white dot.
const DOT_FRAG = `
precision mediump float;
void main() {
    float dist = length(gl_PointCoord - vec2(0.5));
    float mask = 1.0 - smoothstep(0.45, 0.5, dist);
    if (mask <= 0.0) discard;
    float a = 0.30 * mask;
    gl_FragColor = vec4(vec3(a), a);
}`;

// ── Context type ───────────────────────────────────────────────────────────

export interface GLContext {
    gl: WebGLRenderingContext;
    canvas: HTMLCanvasElement;
    meshProgram: WebGLProgram;
    dotProgram: WebGLProgram;
    vertBuf: WebGLBuffer;
    idxBuf: WebGLBuffer;
    dotPos: WebGLBuffer;
    loc: {
        meshPos: number;
        meshCol: number;
        dotPosition: number;
        dotPointSize: WebGLUniformLocation | null;
    };
}

// ── Shader/program helpers ───────────────────────────────────────────────────

function compile(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
    const sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.error('Mesh shader compile error:', gl.getShaderInfoLog(sh));
        gl.deleteShader(sh);
        return null;
    }
    return sh;
}

function linkProgram(gl: WebGLRenderingContext, vsSrc: string, fsSrc: string): WebGLProgram | null {
    const vs = compile(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = compile(gl, gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return null;
    const prog = gl.createProgram();
    if (!prog) return null;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        console.error('Mesh program link error:', gl.getProgramInfoLog(prog));
        gl.deleteProgram(prog);
        return null;
    }
    return prog;
}

// ── Public API ───────────────────────────────────────────────────────────────

export function init(canvas: HTMLCanvasElement): GLContext | null {
    const opts: WebGLContextAttributes = {
        alpha: true,
        premultipliedAlpha: true,
        antialias: true,
        preserveDrawingBuffer: true, // required for toDataURL() PNG export
        depth: false,
        stencil: false,
    };
    const gl = (canvas.getContext('webgl', opts)
        || canvas.getContext('experimental-webgl', opts)) as WebGLRenderingContext | null;
    if (!gl) return null;

    const meshProgram = linkProgram(gl, MESH_VERT, MESH_FRAG);
    const dotProgram = linkProgram(gl, DOT_VERT, DOT_FRAG);
    if (!meshProgram || !dotProgram) return null;

    const vertBuf = gl.createBuffer();
    const idxBuf = gl.createBuffer();
    const dotPos = gl.createBuffer();
    if (!vertBuf || !idxBuf || !dotPos) return null;

    return {
        gl,
        canvas,
        meshProgram,
        dotProgram,
        vertBuf,
        idxBuf,
        dotPos,
        loc: {
            meshPos: gl.getAttribLocation(meshProgram, 'a_pos'),
            meshCol: gl.getAttribLocation(meshProgram, 'a_col'),
            dotPosition: gl.getAttribLocation(dotProgram, 'a_position'),
            dotPointSize: gl.getUniformLocation(dotProgram, 'u_pointSize'),
        },
    };
}

// Tessellate the control grid into an interleaved [x, y, r, g, b] vertex array
// plus a triangle index list. Positions and colors are both bicubic-sampled.
function buildMesh(grid: MeshGrid): { verts: Float32Array; indices: Uint16Array } {
    const rows = grid.length, cols = grid[0].length;
    const nr = (rows - 1) * SUBDIV; // row segments
    const nc = (cols - 1) * SUBDIV; // col segments
    const vCols = nc + 1, vRows = nr + 1;
    const verts = new Float32Array(vRows * vCols * 5);

    let k = 0;
    for (let i = 0; i < vRows; i++) {
        const s = i / SUBDIV;             // continuous row coord 0..rows-1
        for (let j = 0; j < vCols; j++) {
            const t = j / SUBDIV;         // continuous col coord 0..cols-1
            const p = samplePos(grid, s, t);
            const [r, g, b] = sampleColorRGB(grid, s, t);
            verts[k++] = p.x; verts[k++] = p.y;
            verts[k++] = r; verts[k++] = g; verts[k++] = b;
        }
    }

    const indices = new Uint16Array(nr * nc * 6);
    let m = 0;
    for (let i = 0; i < nr; i++) {
        for (let j = 0; j < nc; j++) {
            const a = i * vCols + j;
            const bIdx = a + 1;
            const c = a + vCols;
            const d = c + 1;
            indices[m++] = a; indices[m++] = c; indices[m++] = bIdx;
            indices[m++] = bIdx; indices[m++] = c; indices[m++] = d;
        }
    }
    return { verts, indices };
}

// Decorative dot lattice — rides the same smooth (Catmull-Rom) surface as the
// gradient so the dots line up with the colors beneath them.
function buildDots(grid: MeshGrid): Float32Array {
    const rows = grid.length, cols = grid[0].length;
    const dotCols = 13 * (cols - 1);
    const dotRows = 13 * (rows - 1);
    const out = new Float32Array((dotCols + 1) * (dotRows + 1) * 2);
    let k = 0;
    for (let di = 0; di <= dotCols; di++) {
        for (let dj = 0; dj <= dotRows; dj++) {
            const s = (dj / dotRows) * (rows - 1);
            const t = (di / dotCols) * (cols - 1);
            const p = samplePos(grid, s, t);
            out[k++] = p.x;
            out[k++] = p.y;
        }
    }
    return out;
}

export function render(ctx: GLContext, grid: MeshGrid, showDots: boolean, dpr: number): void {
    const { gl, canvas, loc } = ctx;

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    // ── Mesh pass (tessellated bicubic triangle lattice, opaque) ──
    gl.disable(gl.BLEND);
    gl.useProgram(ctx.meshProgram);

    const { verts, indices } = buildMesh(grid);
    gl.bindBuffer(gl.ARRAY_BUFFER, ctx.vertBuf);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ctx.idxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.DYNAMIC_DRAW);

    const stride = 5 * 4; // 5 floats × 4 bytes
    gl.enableVertexAttribArray(loc.meshPos);
    gl.vertexAttribPointer(loc.meshPos, 2, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(loc.meshCol);
    gl.vertexAttribPointer(loc.meshCol, 3, gl.FLOAT, false, stride, 2 * 4);
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);

    // ── Dot pass (premultiplied alpha blend) ──
    if (showDots) {
        const dots = buildDots(grid);
        gl.bindBuffer(gl.ARRAY_BUFFER, ctx.dotPos);
        gl.bufferData(gl.ARRAY_BUFFER, dots, gl.DYNAMIC_DRAW);

        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.useProgram(ctx.dotProgram);
        gl.uniform1f(loc.dotPointSize, 3 * dpr);

        gl.enableVertexAttribArray(loc.dotPosition);
        gl.vertexAttribPointer(loc.dotPosition, 2, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.POINTS, 0, dots.length / 2);
    }
}

export function dispose(ctx: GLContext): void {
    const { gl } = ctx;
    gl.deleteBuffer(ctx.vertBuf);
    gl.deleteBuffer(ctx.idxBuf);
    gl.deleteBuffer(ctx.dotPos);
    gl.deleteProgram(ctx.meshProgram);
    gl.deleteProgram(ctx.dotProgram);
}
