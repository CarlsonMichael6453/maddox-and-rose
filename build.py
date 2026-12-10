"""Rebuild index.html (one self-contained page) from the files in src/.
Run:  python3 build.py
"""
import pathlib

root = pathlib.Path(__file__).resolve().parent
html = (root / "src" / "index.src.html").read_text(encoding="utf-8")
js = ""
for name in ("engine.js", "chars.js", "world.js", "models.js", "game.js"):
    js += f"\n/* ---- {name} ---- */\n" + (root / "src" / name).read_text(encoding="utf-8").replace("'use strict';", "")
page = html.replace("<!--SCRIPT-->", '<script>\n"use strict";\n{\n' + js + "\n}\n</script>")
(root / "index.html").write_text(page, encoding="utf-8")
print(f"Built index.html ({len(page) // 1024} KB)")
