#!/usr/bin/env python3
"""Stamps the content hash of every viewer file under app/ into index.html and sw.js, so a deploy changes their addresses and reaches installed copies."""
import hashlib
import json
import re
from pathlib import Path

root = Path(__file__).resolve().parent.parent
files = sorted(path.relative_to(root).as_posix() for path in (root / "app").rglob("*") if path.suffix in (".js", ".css"))
versions = {name: hashlib.sha256((root / name).read_bytes()).hexdigest()[:12] for name in files}
build = hashlib.sha256("".join(f"{name}{version}" for name, version in versions.items()).encode()).hexdigest()[:7]

index = root / "index.html"
text = index.read_text(encoding="utf-8")
for name, version in versions.items():
    text = re.sub(rf'"{re.escape(name)}(\?v=[0-9a-f]+)?"', f'"{name}?v={version}"', text)
imports = {f"./{name}": f"./{name}?v={version}" for name, version in versions.items() if name.endswith(".js")}
text = re.sub(r'(<script type="importmap">\n).*?(\n</script>)', lambda match: match.group(1) + json.dumps({"imports": imports}, indent=1) + match.group(2), text, flags=re.S)
text = re.sub(r'<meta name="build" content="[^"]*">', f'<meta name="build" content="{build}">', text)
index.write_text(text, encoding="utf-8")

worker = root / "sw.js"
listed = ", ".join(f'"{name}?v={version}"' for name, version in versions.items())
worker.write_text(re.sub(r"const VIEWER = \[.*?\];", f"const VIEWER = [{listed}];", worker.read_text(encoding="utf-8"), flags=re.S), encoding="utf-8")
print(f"build {build}, {len(files)} files")
