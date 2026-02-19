import type { PathCommand } from '../parser/types';

/**
 * Parse an SVG path-data string into an array of PathCommand objects.
 * All relative commands are converted to absolute.
 */
export function parsePathData(d: string): PathCommand[] {
    if (!d) return [];

    const tokens = tokenize(d);
    const commands: PathCommand[] = [];
    let curX = 0, curY = 0;
    let startX = 0, startY = 0;
    let i = 0;

    while (i < tokens.length) {
        const token = tokens[i];
        if (typeof token === 'string') {
            const cmd = token;
            i++;
            const args: number[] = [];

            // Collect numeric arguments
            while (i < tokens.length && typeof tokens[i] === 'number') {
                args.push(tokens[i] as number);
                i++;
            }

            // Convert to absolute and add
            const absolute = toAbsolute(cmd, args, curX, curY);

            // Possibly multiple implicit commands (e.g. M 1 2 3 4 → M 1 2 L 3 4)
            const split = splitImplicit(absolute.command, absolute.args);
            for (const s of split) {
                commands.push(s);
                // Update cursor
                const pos = getEndPos(s, curX, curY, startX, startY);
                curX = pos.x;
                curY = pos.y;
                if (s.command === 'M') {
                    startX = curX;
                    startY = curY;
                }
                if (s.command === 'Z') {
                    curX = startX;
                    curY = startY;
                }
            }
        } else {
            i++; // skip stray numbers
        }
    }

    return commands;
}

/**
 * Convert PathCommand[] back to an SVG path-data string.
 */
export function serializePathData(cmds: PathCommand[]): string {
    return cmds.map(c => {
        if (c.args.length === 0) return c.command;
        return c.command + c.args.map(n => round(n)).join(',');
    }).join(' ');
}

function round(n: number): string {
    return parseFloat(n.toFixed(4)).toString();
}

// ─── Tokenizer ───

type Token = string | number;

function tokenize(d: string): Token[] {
    const tokens: Token[] = [];
    const re = /([a-zA-Z])|([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)/g;
    let match: RegExpExecArray | null;

    while ((match = re.exec(d)) !== null) {
        if (match[1]) {
            tokens.push(match[1]);
        } else {
            tokens.push(parseFloat(match[2]));
        }
    }
    return tokens;
}

// ─── Relative → Absolute ───

function toAbsolute(
    cmd: string, args: number[], curX: number, curY: number
): { command: string; args: number[] } {
    const upper = cmd.toUpperCase();
    if (cmd === upper) return { command: upper, args }; // already absolute

    const result = [...args];

    switch (upper) {
        case 'M':
        case 'L':
        case 'T':
            for (let i = 0; i < result.length; i += 2) {
                result[i] += curX;
                result[i + 1] += curY;
            }
            break;
        case 'H':
            for (let i = 0; i < result.length; i++) result[i] += curX;
            break;
        case 'V':
            for (let i = 0; i < result.length; i++) result[i] += curY;
            break;
        case 'C':
            for (let i = 0; i < result.length; i += 6) {
                result[i] += curX; result[i + 1] += curY;
                result[i + 2] += curX; result[i + 3] += curY;
                result[i + 4] += curX; result[i + 5] += curY;
            }
            break;
        case 'S':
        case 'Q':
            for (let i = 0; i < result.length; i += 4) {
                result[i] += curX; result[i + 1] += curY;
                result[i + 2] += curX; result[i + 3] += curY;
            }
            break;
        case 'A':
            for (let i = 0; i < result.length; i += 7) {
                result[i + 5] += curX;
                result[i + 6] += curY;
            }
            break;
        // Z has no args
    }

    return { command: upper, args: result };
}

// ─── Split implicit pairs ───

const ARG_COUNTS: Record<string, number> = {
    M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0,
};

function splitImplicit(cmd: string, args: number[]): PathCommand[] {
    const count = ARG_COUNTS[cmd] ?? 0;
    if (count === 0 || args.length <= count) {
        return [{ command: cmd, args }];
    }

    const results: PathCommand[] = [];
    let i = 0;
    let isFirst = true;
    while (i < args.length) {
        const chunk = args.slice(i, i + count);
        // After first M, subsequent pairs are L
        const effectiveCmd = (!isFirst && cmd === 'M') ? 'L' : cmd;
        results.push({ command: effectiveCmd, args: chunk });
        i += count;
        isFirst = false;
    }
    return results;
}

// ─── End position tracking ───

function getEndPos(
    cmd: PathCommand, curX: number, curY: number, startX: number, startY: number
): { x: number; y: number } {
    const a = cmd.args;
    switch (cmd.command) {
        case 'M':
        case 'L':
        case 'T':
            return { x: a[a.length - 2], y: a[a.length - 1] };
        case 'H':
            return { x: a[a.length - 1], y: curY };
        case 'V':
            return { x: curX, y: a[a.length - 1] };
        case 'C':
            return { x: a[a.length - 2], y: a[a.length - 1] };
        case 'S':
        case 'Q':
            return { x: a[a.length - 2], y: a[a.length - 1] };
        case 'A':
            return { x: a[a.length - 2], y: a[a.length - 1] };
        case 'Z':
            return { x: startX, y: startY };
        default:
            return { x: curX, y: curY };
    }
}
