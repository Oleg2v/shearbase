"""Subset the brand fonts (direction A, B under public/fonts/b, C under public/fonts/c) to the glyphs the site uses and trim variable axes.

Run: python3 scripts/subset-fonts.py [a|b|c]   (no argument: every direction)
Output: public/fonts/*.woff2 (committed; rerun only when fonts or charset change).
"""
import io
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset

FS = "node_modules/@fontsource-variable"
# Basic Latin + punctuation used in US construction copy (quotes, dashes, inch/foot marks, ×, °, ø, →).
UNICODES = list(range(0x20, 0x7F)) + [
    0xA0, 0xA9, 0xAE, 0xB0, 0xB7, 0xD7, 0xF8, 0xD8, 0x2013, 0x2014, 0x2018, 0x2019,
    0x201C, 0x201D, 0x2022, 0x2026, 0x2032, 0x2033, 0x2122, 0x2190, 0x2192, 0x2193, 0x2191,
    0x2264, 0x2265, 0x00BD, 0x00BC, 0x00BE, 0x2044,
    0x00B1, 0x2212, 0x215B, 0x215C, 0x215D, 0x215E,  # ± − ⅛ ⅜ ⅝ ⅞ (elevations on drawings)
]

def build(src, dst, axes, subset_first=False):
    font = TTFont(src, lazy=False)
    if axes and not subset_first:
        font = instancer.instantiateVariableFont(font, axes)
    opts = subset.Options()
    opts.flavor = "woff2"
    opts.layout_features = ["kern", "liga", "tnum", "case"]
    opts.name_IDs = ["*"]
    opts.notdef_outline = True
    opts.hinting = False
    sub = subset.Subsetter(opts)
    cmap = font.getBestCmap()
    sub.populate(unicodes=[u for u in UNICODES if u in cmap])
    sub.subset(font)
    if axes and subset_first:
        font = instancer.instantiateVariableFont(font, axes)
    font.flavor = "woff2"
    font.save(dst)
    import os
    print(dst, os.path.getsize(dst), "bytes")

import os, sys
FSS = "node_modules/@fontsource"
want = sys.argv[1:] or ["a", "b", "c"]

if "a" in want:
    build(f"{FS}/archivo/files/archivo-latin-wdth-normal.woff2", "public/fonts/archivo-var.woff2",
          {"wght": (400, 720), "wdth": (100, 125)})
    build(f"{FS}/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2", "public/fonts/jetbrains-mono-500.woff2",
          {"wght": 500})


if "b" in want:
    # Direction B: stencil display (heavy weights only), Geist text, Geist Mono labels.
    os.makedirs("public/fonts/b", exist_ok=True)
    build(f"{FS}/big-shoulders-stencil-display/files/big-shoulders-stencil-display-latin-wght-normal.woff2",
          "public/fonts/b/stencil-var.woff2", {"wght": (500, 900)}, subset_first=True)
    build(f"{FS}/geist/files/geist-latin-wght-normal.woff2", "public/fonts/b/geist-var.woff2", {"wght": (400, 600)}, subset_first=True)
    build(f"{FS}/geist-mono/files/geist-mono-latin-wght-normal.woff2", "public/fonts/b/geist-mono-500.woff2", {"wght": 500}, subset_first=True)

if "c" in want:
    # Direction C: Instrument Sans (display and text), Instrument Serif italic (accents), DM Mono (labels).
    os.makedirs("public/fonts/c", exist_ok=True)
    build(f"{FSS}/instrument-serif/files/instrument-serif-latin-400-italic.woff2", "public/fonts/c/serif-italic.woff2", None)
    build(f"{FSS}/dm-mono/files/dm-mono-latin-400-normal.woff2", "public/fonts/c/mono.woff2", None)
    build(f"{FS}/instrument-sans/files/instrument-sans-latin-wght-normal.woff2", "public/fonts/c/sans-var.woff2", {"wght": (400, 600)}, subset_first=True)
