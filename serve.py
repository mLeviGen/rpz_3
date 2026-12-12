"""Serve the GPS visualizer locally with an explicit MIME type for ES modules."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
FILES = {
    "/": ("index.html", "text/html; charset=utf-8"),
    "/index.html": ("index.html", "text/html; charset=utf-8"),
    "/ui.mjs": ("ui.mjs", "text/javascript; charset=utf-8"),
    "/gps.mjs": ("gps.mjs", "text/javascript; charset=utf-8"),
}

class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        item = FILES.get(urlsplit(self.path).path)
        if item is None:
            self.send_error(404)
            return
        name, kind = item
        payload = (ROOT / name).read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(payload)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(payload)

if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 8003), Handler) as server:
        print("http://127.0.0.1:8003/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass

