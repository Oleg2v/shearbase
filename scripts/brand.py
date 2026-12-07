"""Brand files: three logo lockups (mark + outlined wordmark), marks alone, and the favicon.
Run: python3 scripts/brand.py   (writes public/brand/*.svg and public/favicon.svg)
Text is converted to outlines, so the files render the same everywhere without the font.
"""
import os
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

INK = "#16171a"
PAPER = "#f1efe8"
ACCENT = "#ff4f1f"
OUT = "public/brand"
os.makedirs(OUT, exist_ok=True)

font = instancer.instantiateVariableFont(TTFont("public/fonts/archivo-var.woff2"), {"wght": 690, "wdth": 125})
gs = font.getGlyphSet()
cmap = font.getBestCmap()
UPM = font["head"].unitsPerEm
CAP = font["OS/2"].sCapHeight


def text_path(txt, x, baseline, size, tracking=0.0):
    """Outline `txt` at font `size` (px) with its baseline at y=`baseline`. Returns (d, advance)."""
    pen = SVGPathPen(gs)
    s = size / UPM
    cx = 0.0
    for ch in txt:
        g = cmap[ord(ch)]
        tp = TransformPen(pen, (s, 0, 0, -s, x + cx, baseline))
        gs[g].draw(tp)
        cx += gs[g].width * s + tracking * size
    return pen.getCommands(), cx - tracking * size


def mark(variant, x, y, size, color=INK, knock=PAPER):
    """The three marks on a 32-unit grid, placed at (x, y) and scaled to `size`."""
    k = size / 32
    t = f'transform="translate({x:.2f} {y:.2f}) scale({k:.4f})"'
    if variant == "sill":
        return (f'<g {t} fill="{color}"><path d="M5 2h22v16H5zM8 5v10h16V5z" fill-rule="evenodd"/>'
                f'<rect x="2" y="21" width="28" height="9"/><rect x="14.5" y="9" width="3" height="13"/>'
                f'<rect x="15" y="22" width="2" height="5" fill="{knock}"/></g>')
    if variant == "panel":
        return (f'<g {t} fill="{color}"><rect x="3" y="2" width="26" height="3.5"/><rect x="3" y="2" width="3.5" height="15"/>'
                f'<rect x="3" y="14" width="26" height="3"/><rect x="25.5" y="14" width="3.5" height="14"/>'
                f'<rect x="3" y="25" width="26" height="5"/><path d="M6.5 5.5 25.5 14h-4.4L6.5 7.4z"/></g>')
    # callout: detail bubble, S over B, section arrow
    dS, wS = text_path("S", 0, 0, 9.5)
    dB, wB = text_path("B", 0, 0, 9.5)
    capS = CAP * 9.5 / UPM
    return (f'<g {t}><circle cx="14" cy="16" r="11.5" fill="none" stroke="{color}" stroke-width="2.5"/>'
            f'<path d="M2.5 16h23M25.5 16H31" stroke="{color}" stroke-width="2"/>'
            f'<path d="M26 9.5 31 16l-5 6.5z" fill="{color}"/>'
            f'<path d="{dS}" fill="{color}" transform="translate({14 - wS / 2:.2f} {9.6 + capS / 2:.2f})"/>'
            f'<path d="{dB}" fill="{color}" transform="translate({14 - wB / 2:.2f} {21.4 + capS / 2:.2f})"/></g>')


def svg(w, h, body, title):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.0f} {h:.0f}" width="{w:.0f}" height="{h:.0f}" '
            f'role="img" aria-label="{title.replace("&","&amp;")}"><title>{title.replace("&","&amp;")}</title>{body}</svg>\n')


NAMES = {"sill": "Sill & Bolt", "panel": "Shear Panel S", "callout": "Section Callout"}
for v, name in NAMES.items():
    size = 64
    word, wlen = text_path("SHEARBASE", 0, 0, 40, tracking=0.02)
    pad = 8
    wx = pad + size + 22
    cap = CAP * 40 / UPM
    base = pad + size / 2 + cap / 2
    W = wx + wlen + pad
    H = size + 2 * pad
    for theme, fg, bg in (("ink", INK, PAPER), ("paper", PAPER, INK)):
        body = (f'<rect width="{W:.0f}" height="{H:.0f}" fill="{bg}"/>' if theme == "paper" else "")
        body += mark(v, pad, pad, size, fg, bg) + f'<path d="{word}" fill="{fg}" transform="translate({wx:.2f} {base:.2f})"/>'
        open(f"{OUT}/logo-{v}-{theme}.svg", "w").write(svg(W, H, body, f"Shearbase logo, {name}"))
    open(f"{OUT}/mark-{v}.svg", "w").write(svg(32, 32, mark(v, 0, 0, 32), f"Shearbase mark, {name}"))

# Favicon: the default mark on a paper tile, legible on light and dark tabs.
fav = f'<rect width="32" height="32" rx="6" fill="{PAPER}"/>' + mark("sill", 3, 3, 26)
open("public/favicon.svg", "w").write(svg(32, 32, fav, "Shearbase"))
print("brand files written")
