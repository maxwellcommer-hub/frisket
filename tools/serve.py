#!/usr/bin/env python3
"""Serves the site the way GitHub Pages does: under /frisket/, with /privacy finding privacy.html.

    python3 tools/serve.py        then open http://localhost:8766/frisket/
"""
import http.server, os, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent


class Pages(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".avif": "image/avif", ".webp": "image/webp", ".woff2": "font/woff2"}

    def translate_path(self, path):
        path = path.split("?")[0].split("#")[0]
        rel = path[len("/frisket/"):] if path.startswith("/frisket/") else "__none__"
        found = super().translate_path("/" + rel)
        return found + ".html" if not os.path.exists(found) and os.path.exists(found + ".html") else found

    def send_error(self, code, message=None, explain=None):
        if code != 404:
            return super().send_error(code, message, explain)
        body = (ROOT / "404.html").read_bytes()
        self.send_response(404)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8766
    http.server.ThreadingHTTPServer(("127.0.0.1", port), lambda *a: Pages(*a, directory=str(ROOT))).serve_forever()
