#!/bin/sh
# Start the standard-library campus host from either the release or source tree.
set -eu
cd "$(dirname "$0")"
if [ -f room.py ]; then
    room=room.py
elif [ -f tools/room.py ]; then
    room=tools/room.py
else
    echo "找不到 room.py，请完整解压游戏后再启动。" >&2
    exit 1
fi
if ! command -v python3 >/dev/null 2>&1 || ! python3 -B -c 'import sys; sys.exit(sys.version_info < (3,10))'; then
    echo "需要 Python 3.10 或更新版本。" >&2
    exit 1
fi
# No arguments means a fixed homepage accessible on this computer only.
# With arguments, public access always requires --public-world or --public-url.
if [ "$#" -eq 0 ]; then
    set -- --public-world
fi
exec python3 -B "$room" --port 19490 "$@"
