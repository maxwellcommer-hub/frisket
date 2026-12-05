# Frisket — website

The website for Frisket, the iPhone viewer for Illustrator, Photoshop, InDesign, EPS and PDF files.
Served by GitHub Pages.

| Page | Path |
|------|------|
| Overview | `/` |
| Privacy Policy | `/privacy` |
| Terms of Use | `/terms` |
| Support | `/support` |

## Building

Pages are written in `src/` and wrapped with the shared head, bar and footer:

```
python3 tools/build.py
```

The privacy policy must stay true to the app (`Sources/Blueline/Resources/PrivacyInfo.xcprivacy`
and the App Store label, "Data Not Collected").

© 2026 Maxwell Commer. All rights reserved.
