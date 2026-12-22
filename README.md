# Frisket website

The website for Frisket, the iPhone, iPhone Duo and iPad app that opens, presents and exports
Illustrator, Photoshop, InDesign, EPS and PDF files. Served by GitHub Pages at
https://maxwellcommer-hub.github.io/frisket/

| Page | Path | Source |
|------|------|--------|
| Overview | `/` | `src/index.html` |
| Privacy Policy | `/privacy` | `src/privacy.html` |
| Terms of Use | `/terms` | `src/terms.html` |
| Support | `/support` | `src/support.html` |
| Not found | any other address | `src/404.html` |

The app links to `/privacy`, `/terms` and `/support`, so those addresses can't change.

## Building

Edit the pages in `src/`, never the ones in the root. The build adds the shared head, bar and
footer, and draws the vector art into the overview:

```
python3 tools/build.py
```

## Looking at it

```
python3 tools/serve.py
```

Then open http://localhost:8766/frisket/. It serves the site under `/frisket/` with the same short
addresses and 404 page as GitHub Pages.

## What is where

| File | What it does |
|------|------|
| `assets/site.css` | Colors, type, bar, footer and the reading pages |
| `assets/home.css`, `assets/home.js` | The overview only |
| `src/art/etna.json` | The Etna Rise poster as shapes. Each letter is one path, so it can be cut out |
| `src/art/solar.json` | The Solar System poster's pasteboard art |
| `src/art/letters.json` | AI, PSD, INDD, EPS and PDF as shapes, drawn from the serif in `assets/fonts` |
| `assets/img/` | App screens in light and dark, and the art inside the letters |
| `assets/fonts/` | Noto Serif Display, cut down, for devices without New York. Licence in `OFL.txt` |
| `assets/og.png` | The picture shown when the link is shared, 1200 x 630 |

Every page works without scripts, and with Reduce Motion the scenes stand still. Nothing loads from
another site, so keep it that way: the privacy policy says so.

The privacy policy must also stay true to the app (`PrivacyInfo.xcprivacy` and the App Store label,
"Data Not Collected").

© 2026 Maxwell Commer. All rights reserved.
