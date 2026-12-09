#!/usr/bin/env python3
"""Draws the app icons into icon/: books standing on a shelf."""
from pathlib import Path
from PIL import Image, ImageDraw

S = 2048
BACKGROUND = (138, 84, 40)
PAPER = (247, 239, 225)
PAPER_2 = (233, 216, 190)
BAND = (138, 84, 40)


def leaning_book(x, y, w, h, degrees):
    """Corners of a book tipped left on its bottom-left corner (x, y)."""
    import math
    a = math.radians(degrees)
    up, right = (-math.sin(a), -math.cos(a)), (math.cos(a), -math.sin(a))
    corner = lambda r, t: (x + r * w * right[0] + t * h * up[0], y + r * w * right[1] + t * h * up[1])
    return [corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 1)]


def draw():
    import math
    image = Image.new("RGB", (S, S), BACKGROUND)
    d = ImageDraw.Draw(image)
    u = S / 64
    shelf_top = 44 * u
    shift = -2.5
    books = [(15, 7, 24, PAPER), (22.5, 6, 20, PAPER_2), (29, 5.5, 26, PAPER), (35, 6.5, 22, PAPER_2)]
    for left, width, height, color in books:
        x0, x1, y0 = (left + shift) * u, (left + shift + width) * u, shelf_top - height * u
        d.rounded_rectangle([x0, y0, x1, shelf_top], radius=0.8 * u, fill=color)
        for band in (y0 + 3 * u, shelf_top - 4 * u):
            d.rectangle([x0, band, x1, band + 0.9 * u], fill=BAND)
    last_left, last_width, last_height, _ = books[-1]
    tilt = 20
    pivot = (last_left + shift + last_width) + last_height * math.tan(math.radians(tilt))
    d.polygon(leaning_book(pivot * u, shelf_top, 6 * u, 24 * u, tilt), fill=PAPER)
    d.rounded_rectangle([(10 + shift + 2) * u, shelf_top, (55 + shift + 2) * u, shelf_top + 2.2 * u], radius=0.6 * u, fill=PAPER)
    return image


def main():
    out = Path(__file__).resolve().parent.parent / "icon"
    out.mkdir(exist_ok=True)
    image = draw()
    for name, size in (("apple-touch-icon.png", 180), ("icon-192.png", 192), ("icon-512.png", 512)):
        image.resize((size, size), Image.LANCZOS).save(out / name, optimize=True)


main()
