"""Generate Graphic EQ -> Close animation variants (Material Symbols Rounded geometry).

Both glyphs are round-cap strokes of width 2:
  graphic_eq: 5 vertical bars, close: 2 diagonals.
"""
import json, itertools, os, sys

OUT = sys.argv[1] if len(sys.argv) > 1 else 'public/samples'
_ids = itertools.count(1)
def nid(): return str(next(_ids))

def line(x1, y1, x2, y2): return f"M {x1:g} {y1:g} L {x2:g} {y2:g}"

BARS = [line(4, 11, 4, 13), line(8, 7, 8, 17), line(12, 3, 12, 21), line(16, 7, 16, 17), line(20, 11, 20, 13)]
BAR_X = [4, 8, 12, 16, 20]
DIAG_A = line(6.4, 6.4, 17.6, 17.6)
DIAG_B = line(17.6, 6.4, 6.4, 17.6)
VERT = line(12, 4.08, 12, 19.92)          # a diagonal's length, standing upright
POINT = lambda x, y=12: line(x, y, x, y)

def path(name, d, **extra):
    p = {"id": nid(), "name": name, "type": "path", "pathData": d,
         "strokeColor": "#000000", "strokeWidth": 2, "strokeLinecap": "round"}
    p.update(extra); return p

def group(name, children, **extra):
    g = {"id": nid(), "name": name, "type": "group", "pivotX": 12, "pivotY": 12, "children": children}
    g.update(extra); return g

def block(layer, prop, t0, t1, frm, to, interp="FAST_OUT_SLOW_IN"):
    typ = "path" if prop == "pathData" else "number"
    return {"id": nid(), "layerId": layer["id"], "propertyName": prop, "startTime": t0, "endTime": t1,
            "interpolator": interp, "type": typ, "fromValue": frm, "toValue": to}

TOTAL_MS = 500  # every variant is stretched to this length, keeping its phase proportions

def doc(name, children, duration, blocks):
    k = TOTAL_MS / duration
    for b in blocks:
        b["startTime"] = round(b["startTime"] * k)
        b["endTime"] = round(b["endTime"] * k)
    duration = TOTAL_MS
    return {"version": 1,
            "layers": {"vectorLayer": {"id": nid(), "name": name, "type": "vector", "width": 24, "height": 24,
                                       "children": children}, "hiddenLayerIds": []},
            "timeline": {"animation": {"id": nid(), "name": "anim", "duration": duration, "blocks": blocks}}}

def bars():
    return [path(f"bar_{i+1}", d) for i, d in enumerate(BARS)]

def v1_morph(rotate=False):
    """Tall bars 2 and 4 become the diagonals; bars 1, 3, 5 shrink and fade."""
    b = bars(); dur = 300 if rotate else 250
    blocks = [block(b[1], "pathData", 0, dur, BARS[1], DIAG_A),
              block(b[3], "pathData", 0, dur, BARS[3], DIAG_B)]
    for i in (0, 2, 4):
        blocks += [block(b[i], "pathData", 0, 150, BARS[i], POINT(BAR_X[i])),
                   block(b[i], "strokeAlpha", 0, 150, 1, 0)]
    children = b
    if rotate:
        root = group("root", b); children = [root]
        blocks.append(block(root, "rotation", 0, dur, 0, 90))
    return children, dur, blocks

def v3_scissors():
    """Bars gather into one upright line, which opens like scissors into the X."""
    b = bars(); ga = group("blade_a", [b[1]]); gb = group("blade_b", [b[3]])
    blocks = [block(b[1], "pathData", 0, 150, BARS[1], VERT),
              block(b[3], "pathData", 0, 150, BARS[3], VERT),
              block(b[2], "pathData", 0, 150, BARS[2], VERT),
              block(b[2], "strokeAlpha", 100, 150, 1, 0, "LINEAR"),
              block(ga, "rotation", 150, 350, 0, 45),
              block(gb, "rotation", 150, 350, 0, -45)]
    for i in (0, 4):
        blocks += [block(b[i], "pathData", 0, 150, BARS[i], POINT(12)),
                   block(b[i], "strokeAlpha", 0, 150, 1, 0)]
    return [b[0], b[2], b[4], ga, gb], 350, blocks

def v4_collapse_draw():
    """Bars fold flat onto the midline, then the X is drawn stroke by stroke."""
    b = bars()
    xa = path("x_a", DIAG_A, trimPathEnd=0); xb = path("x_b", DIAG_B, trimPathEnd=0)
    blocks = []
    for i in range(5):
        blocks += [block(b[i], "pathData", 0, 150, BARS[i], POINT(BAR_X[i]), "FAST_OUT_LINEAR_IN"),
                   block(b[i], "strokeAlpha", 100, 150, 1, 0, "LINEAR")]
    blocks += [block(xa, "trimPathEnd", 120, 270, 0, 1), block(xb, "trimPathEnd", 200, 350, 0, 1)]
    return b + [xa, xb], 350, blocks

def v5_scale_swap():
    """EQ shrinks away; the X spins in from the center with a slight overshoot."""
    b = bars(); eq = group("eq", b)
    xg = group("x", [path("x_a", DIAG_A), path("x_b", DIAG_B)], scaleX=0, scaleY=0, rotation=-90)
    blocks = [block(eq, "scaleX", 0, 150, 1, 0, "FAST_OUT_LINEAR_IN"),
              block(eq, "scaleY", 0, 150, 1, 0, "FAST_OUT_LINEAR_IN"),
              block(xg, "scaleX", 100, 300, 0, 1, "OVERSHOOT"),
              block(xg, "scaleY", 100, 300, 0, 1, "OVERSHOOT"),
              block(xg, "rotation", 100, 300, -90, 0)]
    return [eq, xg], 300, blocks

VARIANTS = [("eq_to_close_1", "Morph", lambda: v1_morph()),
            ("eq_to_close_2", "Morph + Spin", lambda: v1_morph(rotate=True)),
            ("eq_to_close_3", "Scissors", v3_scissors),
            ("eq_to_close_4", "Fold + Draw", v4_collapse_draw),
            ("eq_to_close_5", "Shrink + Spin", v5_scale_swap)]

for fname, title, build in VARIANTS:
    children, dur, blocks = build()
    with open(os.path.join(OUT, fname + ".shapeshifter"), "w") as f:
        json.dump(doc(fname, children, dur, blocks), f, indent=2); f.write("\n")
    print(fname, TOTAL_MS, "ms", len(blocks), "blocks")
print(json.dumps({"name": "EQ to Close", "animations": [{"file": f"/samples/{f}.shapeshifter", "name": t} for f, t, _ in VARIANTS]}))
