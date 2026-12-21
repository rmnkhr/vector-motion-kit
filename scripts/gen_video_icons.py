"""Generate the Bell tap animation (traced from a reference video, 24dp).

    python3 scripts/gen_video_icons.py [glyph_dir] [out_dir]

glyph_dir holds the 24px SVGs from fonts.gstatic.com (materialsymbolsrounded,
<name>_<default|fill1>.svg). Each glyph is converted from the 960 grid to a
24x24 viewport and split into the subpaths that move on their own.
"""
import itertools, json, os, re, sys

GLYPHS = sys.argv[1] if len(sys.argv) > 1 else 'glyphs'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'public/samples'
BLACK = '#000000'

# ── SVG path → 24dp absolute subpaths ─────────────────────────────────────

def glyph(name, variant='default'):
    with open(os.path.join(GLYPHS, f'{name}_{variant}.svg')) as f:
        return re.search(r' d="([^"]+)"', f.read()).group(1)

def subpaths(d):
    """Split a Material Symbols path (960 grid, y from -960) into absolute 24dp subpaths."""
    toks = re.findall(r'[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?', d)
    i, cmd = 0, None
    cx = cy = sx = sy = 0.0
    out, cur = [], []
    k = 24 / 960
    P = lambda x, y: f'{x * k:.4g} {(y + 960) * k:.4g}'
    def num():
        nonlocal i
        v = float(toks[i]); i += 1; return v
    while i < len(toks):
        if re.match(r'[A-Za-z]', toks[i]):
            cmd = toks[i]; i += 1
            if cmd in 'Zz':
                cur.append('Z'); out.append(' '.join(cur)); cur = []
                cx, cy = sx, sy
                continue
        rel = cmd.islower(); c = cmd.upper()
        ox, oy = (cx, cy) if rel else (0, 0)
        if c == 'M':
            x, y = num() + ox, num() + oy
            if cur: out.append(' '.join(cur))
            cur = ['M', P(x, y)]; cx, cy = sx, sy = x, y
            cmd = 'l' if rel else 'L'   # implicit lineto after moveto
        elif c == 'L':
            x, y = num() + ox, num() + oy; cur += ['L', P(x, y)]; cx, cy = x, y
        elif c == 'H':
            x = num() + (cx if rel else 0); cur += ['L', P(x, cy)]; cx = x
        elif c == 'V':
            y = num() + (cy if rel else 0); cur += ['L', P(cx, y)]; cy = y
        elif c == 'Q':
            x1, y1, x, y = num() + ox, num() + oy, num() + ox, num() + oy
            cur += ['Q', P(x1, y1), P(x, y)]; cx, cy = x, y
        elif c == 'T':
            x, y = num() + ox, num() + oy; cur += ['T', P(x, y)]; cx, cy = x, y
        elif c == 'C':
            a = [num() for _ in range(6)]
            pts = [(a[j] + ox, a[j + 1] + oy) for j in (0, 2, 4)]
            cur += ['C'] + [P(*p) for p in pts]; cx, cy = pts[2]
        else:
            raise ValueError(f'unsupported command {cmd}')
    if cur: out.append(' '.join(cur))
    return out

def join(*parts): return ' '.join(parts)

# ── ShapeShifter document helpers ─────────────────────────────────────────

_ids = itertools.count(1)
def nid(): return str(next(_ids))

def fill(name, d, **extra):
    p = {'id': nid(), 'name': name, 'type': 'path', 'pathData': d, 'fillColor': BLACK}
    p.update(extra); return p

def stroke(name, d, width=2, **extra):
    p = {'id': nid(), 'name': name, 'type': 'path', 'pathData': d, 'strokeColor': BLACK,
         'strokeWidth': width, 'strokeLinecap': 'round', 'strokeLinejoin': 'round'}
    p.update(extra); return p

def group(name, children, px=12, py=12, **extra):
    g = {'id': nid(), 'name': name, 'type': 'group', 'pivotX': px, 'pivotY': py, 'children': children}
    g.update(extra); return g

def block(layer, prop, t0, t1, frm, to, interp='FAST_OUT_SLOW_IN'):
    typ = 'path' if prop == 'pathData' else 'number'
    return {'id': nid(), 'layerId': layer['id'], 'propertyName': prop, 'startTime': t0, 'endTime': t1,
            'interpolator': interp, 'type': typ, 'fromValue': frm, 'toValue': to}

def keys(layer, prop, frames, interp='FAST_OUT_SLOW_IN'):
    """frames: [(t, value), ...] → one block per segment."""
    return [block(layer, prop, t0, t1, a, b, interp) for (t0, a), (t1, b) in zip(frames, frames[1:])]

def doc(name, children, blocks):
    # A group named like the vector would make Android (and our player) animate the whole icon.
    def names(nodes):
        for n in nodes:
            yield n['name']; yield from names(n.get('children', []))
    assert name not in set(names(children)), f'{name}: a layer shares the vector name'
    duration = max(b['endTime'] for b in blocks)
    return {'version': 1,
            'layers': {'vectorLayer': {'id': nid(), 'name': name, 'type': 'vector', 'width': 24, 'height': 24,
                                       'children': children}, 'hiddenLayerIds': []},
            'timeline': {'animation': {'id': nid(), 'name': 'anim', 'duration': duration, 'blocks': blocks}}}

# ── Icons ─────────────────────────────────────────────────────────────────

def bell():
    """Rings as in the video (angles and clapper offsets read off it at 60 fps):
    one big push, quick fading swings, and the clapper flung further out on
    every swing, snapping across the rim and swinging on after the bell stops."""
    # traced from the video (5.5 px per dp): domed body, flared rim, half-round ball
    body = stroke('bell_path', 'M 12 18.5 L 19.85 18.5 L 19.85 17.6 L 17.85 15.3 L 17.85 10.2 '
                  'C 17.85 7.3 15.95 5.3 13.45 4.65 C 13.65 3.55 13.1 2.6 12 2.6 C 10.9 2.6 10.35 3.55 '
                  '10.55 4.65 C 8.1 5.3 6.25 7.3 6.25 10.2 L 6.25 15.3 L 4.2 17.6 L 4.2 18.5 Z', width=1.75)
    ball = stroke('clapper_path', 'M 9.35 18.9 C 9.35 20.45 10.55 21.85 12 21.85 '
                  'C 13.45 21.85 14.65 20.45 14.65 18.9', width=1.75, strokeLinecap='butt')
    clapper = group('clapper', [ball], px=12, py=19)
    root = group('bell_group', [clapper, body], px=12, py=4.4)
    # the video's angles (peak -20°) scaled by 0.66: the traced bell is wide,
    # and at full tilt its rim corners would leave the 24dp frame
    swing = [(t, round(v * 0.66, 1)) for t, v in
             [(0, 0), (67, -20), (117, -19), (233, 15), (283, -12), (333, 14), (400, -12), (467, 16),
              (533, -12), (600, -3), (650, 0)]]
    b = keys(root, 'rotation', swing)
    ball = [(0, 0), (83, 0), (150, -1.2), (233, -2.8), (267, 2.9), (333, -2.6), (392, 2.8), (467, -3),
            (508, 2.7), (567, -2.8), (658, 1.9), (767, -0.9), (850, 0)]
    b += keys(clapper, 'translateX', ball)
    return 'bell', 'Bell', [root], b

ICONS = [bell]

entries = []
for build in ICONS:
    fname, title, children, blocks = build()
    with open(os.path.join(OUT, fname + '.shapeshifter'), 'w') as fh:
        json.dump(doc(fname, children, blocks), fh, indent=2); fh.write('\n')
    print(f'{fname}: {max(b["endTime"] for b in blocks)} ms, {len(blocks)} blocks')
    entries.append({'file': f'/samples/{fname}.shapeshifter', 'name': title})
print(json.dumps(entries))
