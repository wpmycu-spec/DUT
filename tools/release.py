"""Package single-player and shared campus builds from a strict allowlist.

Run from any directory with Python 3.10 or newer. No Git, network, developer
test dependency or credentials are required. The output never contains a
running host's SQLite database, photos, private rooms or browser storage.
"""
from __future__ import annotations

import argparse
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo
import os
import re

if __package__:
    from . import build, offline
else:
    import build
    import offline


ROOT = build.root
GAME = "云游大工.html"
WEB = "云游大工-静态网站.zip"
BUNDLE = "云游大工-联机整包.zip"
HOST = ["room", "offline", "social", "lan_guide", "community_dorm", "community_events", "community_bridge", "community_study"]
GUIDES = ["手机与离线", "联机", "联机部署", "寝室", "自习与室内", "校园活动", "校园任务", "造桥赛", "学期与实验", "操作与性能"]
LAUNCHERS = [f"start-{kind}.{ext}" for kind in ("world", "lan") for ext in ("sh", "cmd")]
HEADER = "云游大工/"
# Keep the build reproducible across time zones, and all shell scripts executable.
ZIP_TIME = (2026, 1, 1, 0, 0, 0)


def pack_text(file: Path, eol="\n", bom=False):
    data = build.read(file)
    if not data.strip():
        raise ValueError(f"Missing content in {file.name}")
    return data.replace("\n", eol).encode("utf-8-sig" if bom else "utf-8")


def members(html: bytes):
    yield GAME, html
    yield "开始游玩.txt", pack_text(ROOT / "docs/开始游玩.md", "\r\n", True)
    yield "THIRD_PARTY_NOTICES.md", pack_text(ROOT / "THIRD_PARTY_NOTICES.md")
    if (ROOT / "LICENSE").is_file():
        yield "LICENSE", pack_text(ROOT / "LICENSE")
    for name in LAUNCHERS:
        yield name, pack_text(ROOT / name, "\r\n" if name.endswith(".cmd") else "\n")
    for stem in HOST:
        yield stem + ".py", pack_text(ROOT / "tools" / (stem + ".py"))
    for name in ("worker.js", "campus-180.png", "campus-192.png", "campus-512.png"):
        key = "assets/offline/" + name
        yield key, (ROOT / key).read_bytes()
    for stem in GUIDES:
        name = "docs/" + stem + ".md"
        yield name, pack_text(ROOT / name)
    yield "campus/network.md", pack_text(ROOT / "campus/network.md")


def validate(html: bytes):
    if not html.startswith(b"<!doctype html>") or not html.strip().endswith(b"</html>"):
        raise ValueError("Missing HTML start or end")
    for token in (b"window.sessionEval", b"window.check=", b"window.campusProfile=",
                  b"window.tickTest", b"<!--ENGINE-->", b"%%CAMPUS_POSTCARD%%",
                  b'/workspace/'):
        if token in html:
            raise ValueError(f"Unexpected template or dev marker: {token!r}")
    for token in (b"THREE", b"Permission is hereby granted", b"OpenStreetMap contributors",
                  b"ODbL", b"startCampus().catch", b'id="campus-data"', b"id=\"campus-credits\""):
        if token not in html:
            raise ValueError(f"Incomplete package, missing {token!r}")
    if html.count(b"data:audio/mpeg;base64,") != len(build.sounds):
        raise ValueError("Audio manifest mismatch")
    # Only a running host may advertise its own same-origin capabilities.
    if re.search(rb'<meta\b[^>]*\sname\s*=\s*["\']?campus-(?:service|world|offline)\b', html, re.I):
        raise ValueError("Unexpected server configuration in standalone HTML")
    if re.search(rb'<(?:script|img|audio|video|iframe)\b[^>]*\bsrc\s*=\s*["\'](?:https?:)?//', html, re.I):
        raise ValueError("External executable or art dependency")


def website(html):
    """A link-playable static site scoped to its own hosting directory."""
    marker = b'<meta name="campus-install" content="static">'
    files = {"index.html": html.replace(b"</head>", marker+b"</head>", 1),
             offline.MANIFEST[1:]: offline.manifest("./")}
    for size in offline.SIZES:
        name = f"campus-{size}.png"
        files[name] = (ROOT / "assets/offline" / name).read_bytes()
    return files


def write_archive(archive, files, prefix=""):
    with ZipFile(archive, "w") as bundle:
        for path, content in sorted(files.items()):
            item = ZipInfo(prefix + path, ZIP_TIME)
            item.create_system = 3
            item.external_attr = (0o100755 if path.endswith(".sh") else 0o100644) << 16
            bundle.writestr(item, content, compress_type=ZIP_DEFLATED, compresslevel=9)
    with ZipFile(archive) as bundle:
        if bundle.testzip() or set(bundle.namelist()) != {prefix + k for k in files}:
            raise ValueError("Archive integrity check failed")
        for path, expected in files.items():
            if bundle.read(prefix + path) != expected:
                raise ValueError(f"Bad archive member {path}")


def release(folder):
    out = Path(folder).resolve()
    out.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=out, prefix=".pack-") as name:
        stage = Path(name)
        page = build.build(dest=stage / GAME)
        html = page.read_bytes()
        validate(html)
        archive = stage / BUNDLE
        web = stage / WEB
        write_archive(archive, dict(members(html)), HEADER)
        write_archive(web, website(html))
        records = []
        for path in (page, archive, web):
            checksum = sha256(path.read_bytes()).hexdigest()
            records.append(f"{checksum}  {path.name}\n")
            os.replace(path, out / path.name)
            print(path.name, (out / path.name).stat().st_size, checksum)
        (stage / "SHA256SUMS.txt").write_bytes("".join(records).encode("utf-8"))
        os.replace(stage / "SHA256SUMS.txt", out / "SHA256SUMS.txt")
    return out / GAME, out / BUNDLE


if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="构建单人 HTML、联机整包和静态网站。游戏不预设公网服务器地址。",
        epilog="完整解压后，房主可运行 start-world 脚本在本机开启主世界。局域网和 HTTPS 配置见 docs/联机部署.md。")
    parser.add_argument("--out", type=Path, default=ROOT / "dist", help="输出目录，默认为工程内的 dist")
    release(parser.parse_args().out)
