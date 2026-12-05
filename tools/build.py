#!/usr/bin/env python3
"""Builds the site's pages from src/*.html: each gets the same head, bar and footer.

    python3 tools/build.py

src files start with a front block of `key: value` lines (title, description, nav), a line
`---`, then the page body.
"""
import pathlib, html

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = "https://maxwellcommer-hub.github.io/frisket"
CONTACT = "frisket@maxwellcommer.com"

MARK = """<svg class="mark" viewBox="200 200 674 624" aria-hidden="true"><g transform="translate(64 -64)"><path class="piece" d="M250 774 C 250 460 460 250 774 250 C 774 564 564 774 250 774 Z"/></g><path class="cut" d="M250 774 C 250 460 460 250 774 250 C 774 564 564 774 250 774 Z"/><rect class="tip" x="226" y="750" width="48" height="48"/><rect class="tip" x="750" y="226" width="48" height="48"/></svg>"""

NAV = [("index", "Overview", "./"), ("support", "Support", "support"), ("privacy", "Privacy", "privacy"), ("terms", "Terms", "terms")]


def page(name, meta, body):
    title = meta["title"]
    full = "Frisket" if name == "index" else f"{title} · Frisket"
    cur, wide = ' aria-current="page"', ' class="wide"'
    links = "".join(
        f'<a href="{href}"{cur if key == name else ""}{wide if key == "index" else ""}>{label}</a>'
        for key, label, href in NAV)
    path = "" if name == "index" else name
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<title>{html.escape(full)}</title>
<meta name="description" content="{html.escape(meta['description'])}">
<link rel="canonical" href="{SITE}/{path}">
<meta property="og:title" content="{html.escape(full)}">
<meta property="og:description" content="{html.escape(meta['description'])}">
<meta property="og:type" content="website">
<meta property="og:url" content="{SITE}/{path}">
<meta property="og:image" content="{SITE}/assets/og.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="assets/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="assets/apple-touch-icon.png">
<link rel="stylesheet" href="assets/site.css">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="bar"><div class="in">
<a class="brand" href="./">{MARK}<span>Frisket</span></a>
<nav aria-label="Site">{links}</nav>
</div></header>
{body.strip()}
<footer><div class="in">
<nav aria-label="Footer"><a href="./">Overview</a><a href="support">Support</a><a href="privacy">Privacy Policy</a><a href="terms">Terms of Use</a><a href="mailto:{CONTACT}">{CONTACT}</a></nav>
<p class="legal">© 2026 Maxwell Commer. Frisket is an independent app and isn’t made, endorsed or sponsored by Adobe. Adobe, Illustrator, Photoshop, InDesign and PostScript are either registered trademarks or trademarks of Adobe in the United States and/or other countries. Apple, iPhone and App Store are trademarks of Apple Inc.</p>
</div></footer>
</body>
</html>
"""


def main():
    for src in sorted((ROOT / "src").glob("*.html")):
        head, body = src.read_text().split("\n---\n", 1)
        meta = dict(line.split(": ", 1) for line in head.strip().splitlines())
        body = body.replace("{{CONTACT}}", CONTACT).replace("{{SITE}}", SITE)
        (ROOT / src.name).write_text(page(src.stem, meta, body))
        print("built", src.name)


if __name__ == "__main__":
    main()
