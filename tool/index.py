#!/usr/bin/env python3
"""Writes novels/index.json from each novels/<slug>/meta.json and its episode files."""
import hashlib
import json
import re
from pathlib import Path


def number_order(folder):
    return [int(part) if part.isdigit() else part for part in re.split(r"(\d+)", folder.name)]


root = Path(__file__).resolve().parent.parent / "novels"
novels = []
for folder in sorted((p for p in root.iterdir() if (p / "meta.json").is_file()), key=number_order):
    meta = json.loads((folder / "meta.json").read_text(encoding="utf-8"))
    episodes = []
    for file in sorted(folder.glob("*.txt")):
        text = file.read_text(encoding="utf-8")
        title = next(line for line in text.splitlines() if line.strip()).lstrip("# ").strip()
        version = hashlib.sha256(text.encode("utf-8")).hexdigest()[:12]
        episodes.append({"file": file.name, "title": title, "length": len(text), "version": version})
    novels.append({"slug": folder.name, **meta, "episodes": episodes})
(root / "index.json").write_text(json.dumps(novels, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"{len(novels)} novels, {sum(len(n['episodes']) for n in novels)} episodes")
