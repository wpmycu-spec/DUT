#!/bin/sh
# Ask before binding to a private network. Reuse the standard host launcher.
set -eu
cd "$(dirname "$0")"
exec sh ./start-world.sh --guide "$@"
