#!/usr/bin/env python3
"""Draws iPhone launch images into icon/splash/ with headless Chrome and lists them in index.html."""
import re
import subprocess
import tempfile
from pathlib import Path

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
# Portrait CSS size and pixel ratio of each iPhone screen.
SCREENS = [
    (440, 956, 3), (430, 932, 3), (428, 926, 3), (420, 912, 3), (414, 896, 3), (414, 896, 2),
    (414, 736, 3), (402, 874, 3), (393, 852, 3), (390, 844, 3), (375, 812, 3), (375, 667, 2),
]
THEMES = {"light": "#f7f3ec", "dark": "#1c1a17"}
ICON_SIZE = 120

root = Path(__file__).resolve().parent.parent
out = root / "icon" / "splash"
out.mkdir(parents=True, exist_ok=True)
for old in out.glob("*.png"):
    old.unlink()

links = []
with tempfile.TemporaryDirectory() as temp:
    for theme, paper in THEMES.items():
        for width, height, ratio in SCREENS:
            page = Path(temp) / "splash.html"
            page.write_text(
                f"<!doctype html><html><body style='margin:0;width:{width}px;height:{height}px;display:grid;place-items:center;background:{paper}'>"
                f"<img src='{(root / 'icon' / 'icon-1024.png').as_uri()}' "
                f"style='width:{ICON_SIZE}px;height:{ICON_SIZE}px;border-radius:{ICON_SIZE * 0.2237}px'></body></html>",
                encoding="utf-8",
            )
            name = f"{theme}-{width * ratio}x{height * ratio}.png"
            subprocess.run(
                [CHROME, "--headless=new", "--hide-scrollbars", f"--user-data-dir={temp}/profile",
                 f"--window-size={width},{height}", f"--force-device-scale-factor={ratio}",
                 f"--screenshot={out / name}", page.as_uri()],
                check=True, capture_output=True,
            )
            media = (f"(device-width: {width}px) and (device-height: {height}px) and (-webkit-device-pixel-ratio: {ratio})"
                     f" and (orientation: portrait) and (prefers-color-scheme: {theme})")
            links.append(f'<link rel="apple-touch-startup-image" href="icon/splash/{name}" media="{media}">')

index = root / "index.html"
html = re.sub(r'<link rel="apple-touch-startup-image"[^\n]*\n', "", index.read_text(encoding="utf-8"))
anchor = '<link rel="apple-touch-icon" href="icon/apple-touch-icon.png">\n'
index.write_text(html.replace(anchor, anchor + "".join(line + "\n" for line in links)), encoding="utf-8")
print(f"{len(links)} launch images")
