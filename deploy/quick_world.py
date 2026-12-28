"""Start a temporary shared world without opening a public inbound game port."""
import argparse
import os
from pathlib import Path
import re
import signal
import subprocess
import sys
import threading
from time import monotonic, sleep


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", type=Path, required=True)
    ap.add_argument("--cloudflared", default="cloudflared")
    ap.add_argument("--port", type=int, default=19490)
    args = ap.parse_args()
    os.umask(0o077)
    data = args.data.resolve()
    data.mkdir(exist_ok=True, parents=True, mode=0o700)
    link = data / "link.txt"
    if link.exists() or (data / "pinned-invite.txt").exists():
        raise SystemExit("Use a separate temporary data directory without an active invitation")
    stop = threading.Event()
    for sig in (signal.SIGTERM, signal.SIGINT):
        signal.signal(sig, lambda *_: stop.set())
    tunnel = subprocess.Popen([args.cloudflared, "tunnel", "--no-autoupdate",
        "--protocol", "http2", "--url", f"http://127.0.0.1:{args.port}"],
        stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, errors="replace")
    url = []
    def read_status():
        for line in tunnel.stdout:
            m = re.search(r"https://[a-z0-9-]+[.]trycloudflare[.]com\b", line)
            if m and not url:
                url.append(m[0])
            if "Registered tunnel connection" in line:
                print("Tunnel connected", flush=True)
            elif "ERR " in line:
                print("Tunnel error: " + re.sub(r"https?://[^ ]+|/go/[a-f0-9]+","[redacted]",line.strip())[:200],flush=True)
    threading.Thread(target=read_status, daemon=True).start()
    app = None
    try:
        start = monotonic()
        while not stop.wait(.25):
            if tunnel.poll() is not None:
                raise RuntimeError("cloudflared exited")
            if app is None and url:
                app = subprocess.Popen([sys.executable, "-B", str(Path(__file__).with_name("one_world.py")),
                    "--temporary","--origin",url[0],"--data",str(data),"--port",str(args.port)])
            if app is not None and app.poll() is not None:
                raise RuntimeError("game service exited")
            if not link.exists() and monotonic()-start > 80:
                raise RuntimeError("tunnel startup timed out")
    finally:
        for proc in [app, tunnel]:
            if proc is not None and proc.poll() is None:
                proc.terminate()
                try: proc.wait(8)
                except subprocess.TimeoutExpired:
                    proc.kill()
                    proc.wait()


if __name__ == "__main__":
    main()
