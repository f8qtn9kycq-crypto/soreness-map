"""CI-only loopback fixture. Never enables or accepts a public mode switch."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import argparse


class ReaderFixture(SimpleHTTPRequestHandler):
    def do_GET(self):
        if urlsplit(self.path).path != "/assets/freehand-app.js":
            return super().do_GET()
        app = Path("assets/freehand-app.js").read_bytes()
        on, off = b"const writerBuildEnabled=true;", b"const writerBuildEnabled=false;"
        if app.count(on) + app.count(off) != 1:
            self.send_error(500, "Expected exactly one compiled pose writer flag")
            return
        body = app.replace(on, off)
        self.send_response(200)
        self.send_header("Content-Type", "text/javascript; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("port", type=int)
    args = parser.parse_args()
    ThreadingHTTPServer(("127.0.0.1", args.port), ReaderFixture).serve_forever()
