"""Optional Linux Chromium check of the real installed application.

python -B tests/pwa_desktop.py
python -B tests/pwa_desktop.py --world

Only the loopback server, temporary profile and private desktop directories
are used. The DevTools PWA commands exercise installation and launch. The
in-game install button and platform-specific help are in offline_browser.py.
"""
import argparse
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import shutil
import sys
from tempfile import TemporaryDirectory
from threading import Thread

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

from network_world import ROOT, room, server
import build
import release


@contextmanager
def entry(folder, world):
    page = folder / room.PAGE
    build.build(False, dest=page)
    if world:
        with server(page) as host:
            yield host.url
        return
    # A shared host can have many independent apps under different paths.
    site = folder / "web" / "DUT"
    site.mkdir(parents=True)
    for name, data in release.website(page.read_bytes()).items():
        (site / name).write_bytes(data)
    handler = partial(SimpleHTTPRequestHandler, directory=str(site.parent))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as host:
        thread = Thread(target=host.serve_forever, daemon=True)
        thread.start()
        try:
            yield f"http://127.0.0.1:{host.server_port}/DUT/"
        finally:
            host.shutdown()
            thread.join(3)


def desktop(folder):
    # Chromium may call XDG helpers to register a shortcut or an icon.
    env = {"HOME": str(folder), "PATH": os.environ["PATH"], "LANG": "C.UTF-8"}
    for kind in ("CONFIG_HOME", "DATA_HOME", "CACHE_HOME", "RUNTIME_DIR", "STATE_HOME", "DESKTOP_DIR"):
        path = folder / kind
        path.mkdir(mode=0o700)
        env["XDG_" + kind] = str(path)
    (folder / "CONFIG_HOME/user-dirs.dirs").write_text('XDG_DESKTOP_DIR="$HOME/DESKTOP_DIR"\n')
    return env


def check(context, profile, url):
    context.set_default_timeout(180000)
    page = context.pages[0]
    page.goto(url)
    page.wait_for_selector("#installHint")
    tools = context.new_cdp_session(page)
    app = tools.send("Page.getAppManifest")
    assert not app["errors"] and app["manifest"]["id"] == url
    assert app["manifest"]["display"] == "kStandalone" and app["manifest"]["orientation"] == "LANDSCAPE"
    assert not tools.send("Page.getInstallabilityErrors")["installabilityErrors"]
    params = {"manifestId": url}
    tools.send("PWA.install", {**params, "installUrlOrBundleUrl": url})
    try:
        expected = Image.open(ROOT / "assets/offline/campus-512.png").convert("RGB")
        files = (profile / "Default/Web Applications").rglob("512.png")
        assert any(not ImageChops.difference(expected, Image.open(f).convert("RGB")).getbbox()
                   for f in files), "Chromium did not install the custom app icon"
        # DevTools installs can default to the user's tab preference.
        # Select the browser's own window option, without emulating CSS.
        tools.send("PWA.changeAppUserSettings", {**params, "displayMode": "standalone"})
        with context.expect_page() as opened:
            target = tools.send("PWA.launch", params)
        window = opened.value
        window.wait_for_load_state("domcontentloaded")
        client = context.new_cdp_session(window)
        window_id = tools.send("Browser.getWindowForTarget", target)["windowId"]
        assert window_id == client.send("Browser.getWindowForTarget")["windowId"]
        assert window_id != tools.send("Browser.getWindowForTarget")["windowId"]
        window.wait_for_function("window.gameStarted || !document.querySelector('#fatal').hidden")
        assert window.url == url and window.evaluate("!!window.gameStarted")
        assert window.evaluate("matchMedia('(display-mode: standalone)').matches")
        assert window.locator("#installHint").is_hidden()
        window.close()
        print("PASS installed icon, standalone window, launch URL and no repeat prompt", flush=True)
    finally:
        tools.send("PWA.uninstall", params)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--world", action="store_true")
    args = parser.parse_args()
    if not sys.platform.startswith("linux") or not shutil.which("chromium"):
        parser.error("requires Linux and a recent Chromium with DevTools PWA commands")
    with TemporaryDirectory(prefix="campus-pwa-") as tmp, sync_playwright() as pw:
        root = Path(tmp)
        with entry(root, args.world) as address:
            user = root / "profile"
            with pw.chromium.launch_persistent_context(
                user_data_dir=user, executable_path=shutil.which("chromium"), headless=True,
                env=desktop(root), no_viewport=True, args=["--use-angle=swiftshader",
                    "--enable-unsafe-swiftshader", "--disable-background-networking"]
            ) as browser:
                check(browser, user, address)
