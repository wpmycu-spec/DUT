"""Run one isolated material probe inside the game's private WebGL scope."""
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import build, view


def sample_lighting(probe, *, width=320, height=240, touch=False):
    # Replace the inspector including its onload hook. The shader, uniforms
    # and assets are real, but no world, saved character or network is needed.
    with TemporaryDirectory() as folder, view.sync_playwright() as pw:
        source = build.code
        with patch.object(build, "code", lambda name: probe if name == "inspect" else source(name)):
            doc = build.build(True, Path(folder) / "lighting.html")
        browser = view.launch(pw, "soft")
        server, url = view.local_preview(doc)
        try:
            page = browser.new_page(viewport={"width": width, "height": height},
                                    is_mobile=touch, has_touch=touch)
            errors = []
            page.on("pageerror", lambda err: errors.append(str(err)))
            page.on("console", lambda msg: errors.append(msg.text[:2000]) if msg.type == "error" else None)
            page.route("**/*", lambda r: r.continue_() if r.request.url == url else r.abort())
            page.goto(url, timeout=120000)
            result = page.evaluate("sampleLighting()")
            assert not errors, errors
            return result
        finally:
            browser.close()
            server.shutdown()
            server.server_close()
