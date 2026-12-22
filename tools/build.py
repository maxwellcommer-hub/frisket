#!/usr/bin/env python3
"""Builds the site's pages from src/*.html: each gets the same head, bar and footer.

    python3 tools/build.py

src files start with a front block of `key: value` lines (title, description), a line `---`,
then the page body. In a body, {{CONTACT}} is the email address, {{SITE}} the site's address,
{{MARK}} the leaf, {{ETNA}} the wood-type poster cut into pieces (src/art/etna.json) and
{{SOLAR:name}} one of the loose pieces from the Solar System file (src/art/solar.json).
"""
import hashlib, html, json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = "https://maxwellcommer-hub.github.io/frisket"
CONTACT = "frisket@maxwellcommer.com"

LEAF = "M250 774C250 460 460 250 774 250C774 564 564 774 250 774Z"
MARK = (f'<svg class="mark" viewBox="212 172 640 640" aria-hidden="true"><path class="piece" d="{LEAF}" transform="translate(64 -64)"/>'
        f'<path class="cut" d="{LEAF}"/><path class="tip" d="M226 750h48v48h-48zM750 226h48v48h-48z"/></svg>')

NAV = [("support", "Support"), ("privacy", "Privacy"), ("terms", "Terms")]

# What each piece is called out loud, where the character alone wouldn't say it.
SPOKEN = {"&": "ampersand", "[": "bracket", "}": "brace", "$": "dollar sign"}
# The poster's left column, which is what a phone shows.
COLUMN = {"e", "b", "amp", "y2020", "blocks"}


def etna():
    """The Etna poster as pieces: every tile once under the film and once inked, every glyph a piece."""
    tiles = json.loads((ROOT / "src/art/etna.json").read_text())
    defs, ground, pieces, n = [], [], [], 0
    for t in tiles:
        side = "" if t["id"] in COLUMN else " far"
        on = " in" if t["id"] == "amp" else ""
        box = f'x="{t["x"]}" y="{t["y"]}" width="{t["w"]}" height="{t["h"]}"'
        cx, cy = round(t["x"] + t["w"] / 2), round(t["y"] + t["h"] / 2)
        far = round(((t["w"] / 2) ** 2 + (t["h"] / 2) ** 2) ** .5 + 2)
        defs.append(f'<clipPath id="k-{t["id"]}"><circle cx="{cx}" cy="{cy}" r="{far if on else 0}"/></clipPath>')
        holes = []
        for p in t["p"]:
            pid = f"p{n}"
            n += 1
            defs.append(f'<path id="{pid}" d="{p["d"]}" fill-rule="evenodd"/>')
            holes.append(f'<use href="#{pid}" class="hole g-{t["g"]}" data-for="{pid}"/>')
            up = " up" if p["c"] == "&" else ""
            at = ' transform="translate(-8 -40) rotate(-3 526 307)"' if up else ""
            name = SPOKEN.get(p["c"], p["c"])
            x, y, w, h = p["b"][0] - 10, p["b"][1] - 10, p["b"][2] + 20, p["b"][3] + 20
            frame = f"M{x:.0f} {y:.0f}h{w:.0f}v{h:.0f}h-{w:.0f}z"
            grips = "".join(f"M{a - 8:.0f} {b - 8:.0f}h16v16h-16z" for a in (x, x + w) for b in (y, y + h))
            pieces.append(
                f'<g class="bit{side}{on}{up}" id="b-{pid}" data-t="{t["id"]}" data-k="{t["k"]}" data-g="{t["g"]}" '
                f'data-b="{" ".join(map(str, p["b"]))}" role="button" tabindex="-1" aria-label="{html.escape(name)}" aria-pressed="{"true" if up else "false"}"{at}>'
                f'<use href="#{pid}" class="shade"/><use href="#{pid}" class="face k-{t["k"]}"/><use href="#{pid}" class="line under"/><use href="#{pid}" class="line"/>'
                f'<g class="sel"><path d="{frame}" class="halo"/><path d="{frame}"/><path d="{grips}" class="grips"/></g></g>')
        ground.append(
            f'<g class="tile{side}{on}" id="t-{t["id"]}"><rect class="film k-{t["g"]}" {box}/>'
            f'<rect class="ink k-{t["g"]}" clip-path="url(#k-{t["id"]})" {box}/>{"".join(holes)}</g>')
    pieces.sort(key=lambda g: ' up"' in g)  # the one already cut out lies on top
    knife = ('<g id="knife" aria-hidden="true"><path d="M0 0L30-66L62-50Z" class="blade"/><path d="M26-64L68-44L80-66L36-88Z" class="collar"/>'
             '<path d="M38-90L80-69L212-340Q219-362 199-372Q179-381 168-362Z" class="grip"/></g>')
    return (f'<svg class="etna" viewBox="0 0 2000 1125" role="group" aria-label="The Etna wood-type poster. Arrow keys move between letters, Return cuts one out or puts it back.">'
            f'<defs>{"".join(defs)}</defs>{"".join(ground)}<g id="bits">{"".join(pieces)}</g>{knife}</svg>')


def solar(name):
    d = json.loads((ROOT / "src/art/solar.json").read_text())
    return d[name.group(1)]


def asset(path):
    """A link to an asset that changes when the file does, so an update is never served stale."""
    return f"assets/{path}?v={hashlib.sha1((ROOT / 'assets' / path).read_bytes()).hexdigest()[:8]}"


def page(name, meta, body):
    title, home = meta["title"], name == "index"
    full = "Frisket: design files on iPhone and iPad" if home else f"{title} · Frisket"
    links = "".join(f'<a href="{key}"{" aria-current=page" if key == name else ""}>{label}</a>' for key, label in NAV)
    path = "" if home else name
    desc = html.escape(meta["description"])
    script = f'<script src="{asset("home.js")}" defer></script>\n' if home else ""
    script = f'<script src="{asset("site.js")}" defer></script>\n' + script
    sheet = f'<link rel="stylesheet" href="{asset("home.css")}">\n' if home else ""
    # GitHub serves 404.html at any address, however deep, so its links need the site's root.
    base = '<base href="/frisket/">\n' if name == "404" else ""
    robots = '<meta name="robots" content="noindex">\n' if name == "404" else ""
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
{base}<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#000000" media="(prefers-color-scheme: dark)">
<title>{html.escape(full)}</title>
<meta name="description" content="{desc}">
{robots}<link rel="canonical" href="{SITE}/{path}">
<link rel="preload" href="assets/fonts/frisket-serif.woff2" as="font" type="font/woff2" crossorigin>
<meta property="og:title" content="{html.escape(full)}">
<meta property="og:description" content="{desc}">
<meta property="og:type" content="website">
<meta property="og:url" content="{SITE}/{path}">
<meta property="og:image" content="{SITE}/assets/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Frisket. A wood-type ampersand cut out of an orange and black poster.">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="assets/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="assets/apple-touch-icon.png">
<script>document.documentElement.classList.add("js")</script>
<link rel="stylesheet" href="{asset("site.css")}">
{sheet}{script}</head>
<body class="{'home' if home else 'reading'}">
<a class="skip" href="#main">Skip to content</a>
<header class="bar">
<a class="brand" href="./"{" aria-current=page" if home else ""}>{MARK}<span>Frisket</span></a>
<nav aria-label="Site">{links}</nav>
</header>
{body.strip()}
<footer>
<nav aria-label="Footer"><a href="support">Support</a><a href="privacy">Privacy Policy</a><a href="terms">Terms of Use</a><a href="mailto:{CONTACT}">{CONTACT}</a></nav>
<div class="legal">
<p>© 2026 Maxwell Commer. Frisket is an independent app and isn’t made, endorsed or sponsored by Adobe.</p>
<p>Adobe, Creative Cloud, Illustrator, InDesign, Photoshop and PostScript are either registered trademarks or trademarks of Adobe in the United States and/or other countries. Apple, AirDrop, iPad, iPadOS, iPhone and Keychain are trademarks of Apple Inc., registered in the U.S. and other countries and regions. App Store, iCloud and iCloud Drive are service marks of Apple Inc. IOS is a trademark or registered trademark of Cisco in the U.S. and other countries and is used under license.</p>
</div>
</footer>
</body>
</html>
"""


def main():
    for src in sorted((ROOT / "src").glob("*.html")):
        head, body = src.read_text().split("\n---\n", 1)
        meta = dict(line.split(": ", 1) for line in head.strip().splitlines())
        body = body.replace("{{CONTACT}}", CONTACT).replace("{{SITE}}", SITE).replace("{{MARK}}", MARK)
        if "{{ETNA}}" in body:
            body = body.replace("{{ETNA}}", etna())
        body = re.sub(r"\{\{SOLAR:(\w+)\}\}", solar, body)
        (ROOT / src.name).write_text(page(src.stem, meta, body))
        print("built", src.name)


if __name__ == "__main__":
    main()
