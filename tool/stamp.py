#!/usr/bin/env python3
"""Stamps the viewer files' content hashes into index.html and sw.js, so a deploy changes their addresses and reaches installed copies."""
import hashlib
import re
from pathlib import Path

root = Path(__file__).resolve().parent.parent
files = ["app.js", "cover.js", "style.css"]
versions = {name: hashlib.sha256((root / name).read_bytes()).hexdigest()[:12] for name in files}
for target in ["index.html", "sw.js"]:
    path = root / target
    text = path.read_text(encoding="utf-8")
    for name, version in versions.items():
        text = re.sub(rf'"{re.escape(name)}(\?v=[0-9a-f]+)?"', f'"{name}?v={version}"', text)
    path.write_text(text, encoding="utf-8")
print(" ".join(f"{name}={version}" for name, version in versions.items()))
