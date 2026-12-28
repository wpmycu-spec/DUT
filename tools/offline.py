"""Optional static files for an explicitly public, single-origin campus.

The standard room server owns all access, proxy, host and body checks. Nothing
here examines a database, reads credentials, changes an HTML file on disk,
or serves names assembled from a request path.
"""
from __future__ import annotations

from hashlib import sha256
import json
from pathlib import Path

MANIFEST = "/campus-offline.webmanifest"
WORKER = "/campus-offline-worker.js"
SIZES = (180, 192, 512)


def manifest(base="/"):
    # An explicit id resolves relative to the origin, even for a manifest
    # hosted in a subdirectory. Omitting it on the portable site makes the
    # resolved launch URL its identity, preserving neighbouring sites.
    identity = {"id": "/"} if base == "/" else {}
    return json.dumps({
        **identity, "start_url": base, "scope": base, "lang": "zh-CN",
        "name": "云游大工 · 凌水校区", "short_name": "云游大工",
        "description": "永远不会毕业的大工。在凌水校园散步、上课、骑车，留下自己的大学纪念。",
        "display": "standalone", "orientation": "landscape",
        "background_color": "#14233d", "theme_color": "#14233d",
        "icons": [
            {"src": f"{base}campus-{s}.png", "sizes": f"{s}x{s}", "type": "image/png",
             "purpose": "any maskable"} for s in SIZES if s != 180
        ],
    }, ensure_ascii=False, separators=(",", ":")).encode("utf-8")


def load(page, origin):
    """Return (HTML, optional resources). A missing add-on disables just this feature."""
    here = Path(__file__).resolve().parent
    directory = here / "assets" / "offline"
    if not directory.is_dir() and here.name == "tools":
        directory = here.parent / "assets" / "offline"
    world = f'<meta name="campus-world" content="{origin}/">'.encode("ascii")
    if (world not in page or b'id="campus-data"' not in page or
            b'function initOffline()' not in page or b'<meta name="campus-offline"' in page):
        return page, None
    resources = {MANIFEST: ("application/manifest+json; charset=utf-8", manifest())}
    try:
        for name in [f"campus-{s}.png" for s in SIZES] + ["worker.js"]:
            path = directory / name
            if path.is_symlink() or not path.is_file() or not 0 < path.stat().st_size <= 512 * 1024:
                return page, None
            if name == "worker.js":
                resources[WORKER] = ("text/javascript; charset=utf-8", path.read_bytes())
            else:
                resources["/" + name] = ("image/png", path.read_bytes())
    except OSError:
        return page, None
    # Pin the original page (before this one meta element) and each of the
    # four static downloads. An authentication page or rewritten response
    # cannot silently become the next offline copy.
    parts = [page] + [data for path, (_, data) in resources.items() if path != WORKER]
    digests = ".".join(sha256(data).hexdigest() for data in parts)
    size = sum(map(len, parts))
    version = sha256(digests.encode("ascii")).hexdigest()[:24]
    tag = (f'<meta name="campus-offline" content="1.{version}.{size}.{digests}">').encode("ascii")
    return page.replace(world, world + tag, 1), Files(version, resources)


def anonymous(headers):
    return not any(
        k.lower() in ("cookie", "authorization", "proxy-authorization")
        or k.lower().startswith("x-campus-") and k.lower() != "x-campus-copy"
        for k in headers
    )


class Files:
    def __init__(self, version, resources):
        self.version = version
        self.resources = resources

    def stamp(self, handler):
        if handler.headers.get_all("X-Campus-Copy") == ["1"] and anonymous(handler.headers):
            handler.send_header("X-Campus-Offline", self.version)

    def serve(self, handler):
        if handler.command not in ("GET", "HEAD") or handler.path not in self.resources:
            return False
        content_type, body = self.resources[handler.path]
        handler.send_response_only(200)
        handler.send_header("Content-Type", content_type)
        handler.send_header("X-Content-Type-Options", "nosniff")
        handler.send_header("Referrer-Policy", "no-referrer")
        handler.send_header("Cross-Origin-Resource-Policy", "same-origin")
        handler.send_header("Content-Security-Policy", "default-src 'none'; connect-src 'self'; frame-ancestors 'none'")
        if handler.path == WORKER or not anonymous(handler.headers):
            handler.send_header("Cache-Control", "no-store")
        else:
            handler.send_header("Cache-Control", "private, no-cache, must-revalidate")
            self.stamp(handler)
        handler.send_header("Content-Length", str(len(body)))
        handler.send_header("Connection", "close")
        handler.close_connection = True
        handler.end_headers()
        if handler.command == "GET":
            handler.wfile.write(body)
        return True
