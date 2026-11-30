#!/usr/bin/env python3
"""Draws the Runway app icon (light, dark, tinted) and the in-app logo.

A runway in perspective leading to a rising sun: the moment you need to be
somewhere, with the whole run-up planned. Drawn at 4x and scaled down so the
edges are smooth. Output is opaque RGB, as App Store Connect requires.

    python3 tools/make_icon.py
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

SS = 4                 # supersampling factor
OUT = 1024
S = OUT * SS
HORIZON = 0.45 * S
ROOT = Path(__file__).resolve().parent.parent / "Runway" / "Assets.xcassets"


def vertical_gradient(top, bottom):
    strip = Image.new("RGB", (1, 256))
    for y in range(256):
        t = y / 255
        strip.putpixel((0, y), tuple(round(a + (b - a) * t) for a, b in zip(top, bottom)))
    return strip.resize((S, S), Image.BICUBIC)


def runway_mask():
    """White runway from the horizon to past the bottom edge, with the centre dashes cut out."""
    mask = Image.new("L", (S, S), 0)
    d = ImageDraw.Draw(mask)
    top_half, bottom_half = 0.022 * S, 0.34 * S
    bottom_y = 1.02 * S

    def half_width(y):
        t = (y - HORIZON) / (bottom_y - HORIZON)
        return top_half + (bottom_half - top_half) * t

    cx = S / 2
    d.polygon([(cx - top_half, HORIZON), (cx + top_half, HORIZON),
               (cx + bottom_half, bottom_y), (cx - bottom_half, bottom_y)], fill=255)

    # Centre-line dashes, longer as they come closer.
    for t0, t1 in [(0.06, 0.10), (0.15, 0.22), (0.30, 0.42), (0.53, 0.72), (0.85, 1.12)]:
        y0 = HORIZON + (bottom_y - HORIZON) * t0
        y1 = HORIZON + (bottom_y - HORIZON) * t1
        w0, w1 = half_width(y0) * 0.075, half_width(y1) * 0.075
        d.polygon([(cx - w0, y0), (cx + w0, y0), (cx + w1, y1), (cx - w1, y1)], fill=0)
    return mask


def sun_layer(color, glow_alpha):
    """A soft glow, then the half of the sun that is above the horizon."""
    r = 0.17 * S
    cx, cy = S / 2, HORIZON
    layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    if glow_alpha:
        glow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        gr = r * 1.6
        ImageDraw.Draw(glow).ellipse([cx - gr, cy - gr, cx + gr, cy + gr], fill=color + (glow_alpha,))
        layer = Image.alpha_composite(layer, glow.filter(ImageFilter.GaussianBlur(0.07 * S)))
    disc = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(disc).pieslice([cx - r, cy - r, cx + r, cy + r], 180, 360, fill=color + (255,))
    return Image.alpha_composite(layer, disc)


def render(top, bottom, runway, sun, glow_alpha):
    base = vertical_gradient(top, bottom).convert("RGBA")
    base = Image.alpha_composite(base, sun_layer(sun, glow_alpha))
    white = Image.new("RGBA", (S, S), runway + (255,))
    base.paste(white, (0, 0), runway_mask())
    return base.convert("RGB").resize((OUT, OUT), Image.LANCZOS)


def main():
    icon_dir = ROOT / "AppIcon.appiconset"
    logo_dir = ROOT / "Logo.imageset"
    icon_dir.mkdir(parents=True, exist_ok=True)
    logo_dir.mkdir(parents=True, exist_ok=True)

    light = render(top=(112, 128, 255), bottom=(46, 44, 150), runway=(255, 255, 255), sun=(255, 184, 76), glow_alpha=110)
    dark = render(top=(40, 42, 70), bottom=(10, 10, 18), runway=(222, 228, 255), sun=(255, 176, 64), glow_alpha=70)
    tinted = render(top=(18, 18, 18), bottom=(0, 0, 0), runway=(255, 255, 255), sun=(170, 170, 170), glow_alpha=0).convert("L").convert("RGB")

    light.save(icon_dir / "AppIcon.png", optimize=True)
    dark.save(icon_dir / "AppIcon-Dark.png", optimize=True)
    tinted.save(icon_dir / "AppIcon-Tinted.png", optimize=True)
    light.resize((512, 512), Image.LANCZOS).save(logo_dir / "Logo.png", optimize=True)
    print("wrote", icon_dir, logo_dir)


if __name__ == "__main__":
    main()
