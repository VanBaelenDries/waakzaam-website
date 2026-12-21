# Zet het woordmerk om naar lijnen en schrijft de logo-SVG's.
# Gebruik (vanuit de repo): pip install fonttools brotli; python3 tools/huisstijl/logo.py public/fonts/plus-jakarta-sans-latin-800-normal.woff2 docs/huisstijl/logo
import sys, os
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
font_path, out = sys.argv[1], sys.argv[2]
f = TTFont(font_path); gs = f.getGlyphSet(); cmap = f.getBestCmap(); upm = f['head'].unitsPerEm
SIZE = 54.0; s = SIZE/upm; track = -0.03*SIZE
def word_path(x0, base):
    pen = SVGPathPen(gs); bp = BoundsPen(gs); x = x0
    for ch in "waakzaam":
        g = cmap[ord(ch)]
        t = (s, 0, 0, -s, x, base)
        gs[g].draw(TransformPen(pen, t)); gs[g].draw(TransformPen(bp, t))
        x += gs[g].width*s + track
    return pen.getCommands(), bp.bounds, x - track
# eerst meten
_, b, _ = word_path(0, 0)
base = 36 - (b[1]+b[3])/2   # verticaal centreren op het schild
d, b, xend = word_path(76, base)  # 6 px tussenruimte bij schild van 32 px (zoals de website)
W = round(b[2] + 2); 
B="#1B3FA8"; G="#2E9E78"; INK="#121A33"; WIT="#FFFFFF"
def schild(L=B, R=G, C=WIT):
    return (f'<path d="M31 6 L8 14 V34 C8 51 18.5 61 31 66 Z" fill="{L}"/>'
            f'<path d="M33 6 L56 14 V34 C56 51 45.5 61 33 66 Z" fill="{R}"/>'
            f'<path d="M20 37 L29 46 L45 27" fill="none" stroke="{C}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>')
def svg(vb, body, title):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" role="img"><title>{title}</title>{body}</svg>\n'
os.makedirs(out, exist_ok=True)
files = {
 "waakzaam-schild.svg": svg("0 0 64 72", schild(), "Waakzaam"),
 "waakzaam-logo.svg": svg(f"0 0 {W} 72", schild()+f'<path d="{d}" fill="{INK}"/>', "Waakzaam"),
 "waakzaam-logo-op-donker.svg": svg(f"0 0 {W} 72", schild()+f'<path d="{d}" fill="{WIT}"/>', "Waakzaam"),
 "waakzaam-logo-wit.svg": svg(f"0 0 {W} 72", schild(WIT, WIT, INK)+f'<path d="{d}" fill="{WIT}"/>', "Waakzaam"),
 "waakzaam-logo-inkt.svg": svg(f"0 0 {W} 72", schild(INK, INK, WIT)+f'<path d="{d}" fill="{INK}"/>', "Waakzaam"),
}
for n, c in files.items():
    open(os.path.join(out, n), "w").write(c)
print(W, round(base,1), b)
