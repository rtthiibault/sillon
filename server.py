"""Serveur de prévisualisation de Sillon, Python 3.10+."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit, parse_qs, quote
from urllib.request import urlopen
from pathlib import Path
from mimetypes import guess_type
from functools import lru_cache
import json
import re
import sys

ROOT = Path(__file__).resolve().parent
CLIPS = json.loads((ROOT / "assets/clips.js").read_text().split("=", 1)[1].strip().rstrip(";"))
STATIC = {"index.html", "catalog.js", "app.js", "style.css"}
STATIC.update(str(p.relative_to(ROOT)) for p in (ROOT / "assets").glob("*") if p.is_file())


@lru_cache(maxsize=96)
def fetch(url):
    with urlopen(url, timeout=7) as response:
        return response.read(2_000_000)


class Handler(BaseHTTPRequestHandler):
    def preview(self, params):
        # Resolve only the Apple previews shipped with this release.
        album, track = int(params["album"][0]), int(params["track"][0])
        if album not in range(len(CLIPS)) or track not in range(len(CLIPS[album])):
            return self.send_error(404)
        url = CLIPS[album][track][1]
        if not url.startswith("https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview"):
            return self.send_error(400)
        with urlopen(url, timeout=9) as upstream:
            data = upstream.read(2_000_000)
        if data[4:8] != b"ftyp":
            return self.send_error(502)
        requested = re.fullmatch(r"bytes=(\d+)-(\d*)", self.headers.get("Range", ""))
        start, end = 0, len(data) - 1
        if requested:
            start = int(requested[1])
            end = min(end, int(requested[2] or end))
            if start > end:
                return self.send_error(416)
            self.send_response(206)
            self.send_header("Content-Range", f"bytes {start}-{end}/{len(data)}")
        else:
            self.send_response(200)
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Type", "audio/mp4")
        self.send_header("Content-Length", str(end-start+1))
        self.end_headers()
        self.wfile.write(data[start:end+1])

    def do_GET(self):
        target = urlsplit(self.path)
        name = target.path.lstrip("/") or "index.html"
        params = parse_qs(target.query)
        try:
            if name == "api/clip":
                return self.preview(params)
            if name in STATIC:
                data = (ROOT / name).read_bytes()
                mime = guess_type(name)[0] or "application/octet-stream"
            elif name == "api/search":
                query = params["q"][0].strip()[:100]
                url = "https://itunes.apple.com/search?entity=album&country=fr&limit=30&term=" + quote(query)
                data = fetch(url)
                json.loads(data)
                mime = "application/json"
            elif name == "api/art":
                url = params["url"][0]
                if not re.fullmatch(r"https://is[0-9]+-ssl\.mzstatic\.com/image/thumb/[\w./%+~()-]+/(?:400|600)x(?:400|600)bb\.jpg", url) or ".." in url:
                    return self.send_error(400)
                data = fetch(url)
                if not data.startswith(b"\xff\xd8"):
                    return self.send_error(502)
                mime = "image/jpeg"
            else:
                return self.send_error(404)
        except (OSError, ValueError, KeyError):
            return self.send_error(502)
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "private, max-age=86400" if mime == "image/jpeg" else "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(data)


if __name__ == "__main__":
    ThreadingHTTPServer(("0.0.0.0", int(sys.argv[1]) if len(sys.argv)>1 else 3000), Handler).serve_forever()
