# Turns a logged frame (from replay-frame.mjs, replay-from-recording.mjs or
# opponent-frame.mjs) into a picture. Glow is left out; this is only for
# checking shapes and positions.
#
#   python3 tools/paint-frame.py frame.json frame.png [width height]
import json, sys
from PIL import Image, ImageDraw

log = json.load(open(sys.argv[1]))
W = int(sys.argv[3]) if len(sys.argv) > 3 else 1280
H = int(sys.argv[4]) if len(sys.argv) > 4 else 720
img = Image.new("RGB", (W, H), "#050506")
d = ImageDraw.Draw(img)
path = []
clipped = 0  # inside a clip, only shapes fully inside it are meant to show


def points():
    out, cur = [], None
    for p in path:
        if p[0] in ("m", "l"):
            cur = (p[1], p[2]); out.append(cur)
        elif p[0] == "q" and cur:
            (x0, y0), (cx, cy, x1, y1) = cur, p[1:]
            for i in range(1, 9):
                t = i / 8
                out.append(((1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1, (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y1))
            cur = (x1, y1)
    return out


for cmd in log:
    name, st = cmd[0], cmd[-1]
    a = cmd[1:-1]
    if name == "beginPath": path = []
    elif name == "moveTo": path.append(("m", a[0], a[1]))
    elif name == "lineTo": path.append(("l", a[0], a[1]))
    elif name == "quadraticCurveTo": path.append(("q", a[0], a[1], a[2], a[3]))
    elif name == "arc": path.append(("arc", a[0], a[1], a[2]))
    elif name == "closePath": path.append(("z",))
    elif name == "clip": clipped += 1
    elif name == "restore": clipped = max(0, clipped - 1)
    elif name == "fillRect":
        d.rectangle([a[0], a[1], a[0] + a[2], a[1] + a[3]], fill=st.get("fillStyle", "#fff"))
    elif name == "stroke":
        w = max(1, round(st.get("lineWidth", 1)))
        colour = st.get("strokeStyle", "#fff")
        pts = points()
        if any(p[0] == "z" for p in path) and pts: pts.append(pts[0])
        segments, run = [], []
        for p in path:
            if p[0] == "m" and run: segments.append(run); run = []
            if p[0] in ("m", "l", "q"): run.append(p)
        if len(pts) > 1:
            cur = None
            for p in path:
                if p[0] == "m": cur = (p[1], p[2])
                elif p[0] == "l" and cur:
                    d.line([cur, (p[1], p[2])], fill=colour, width=w); cur = (p[1], p[2])
                elif p[0] == "q" and cur:
                    x0, y0 = cur
                    for i in range(1, 9):
                        t = i / 8
                        nx = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * p[1] + t * t * p[3]
                        ny = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * p[2] + t * t * p[4]
                        d.line([cur, (nx, ny)], fill=colour, width=w); cur = (nx, ny)
        for p in path:
            if p[0] == "arc":
                d.ellipse([p[1] - p[3], p[2] - p[3], p[1] + p[3], p[2] + p[3]], outline=colour, width=w)
    elif name == "fill":
        if clipped: continue
        colour = st.get("fillStyle", "#fff")
        arcs = [p for p in path if p[0] == "arc"]
        for p in arcs:
            d.ellipse([p[1] - p[3], p[2] - p[3], p[1] + p[3], p[2] + p[3]], fill=colour)
        pts = points()
        if not arcs and len(pts) > 2:
            d.polygon(pts, fill=colour)
    elif name == "fillText":
        x = a[1] if st.get("textAlign") == "left" else a[1] - 4 * len(str(a[0]))
        d.text((x, a[2] - (14 if st.get("textBaseline") == "bottom" else 0)), str(a[0]), fill=st.get("fillStyle", "#fff"))
img.save(sys.argv[2])
