#!/bin/sh
cd "$(dirname "$0")" || exit 1
[ "$(uname -m)" = arm64 ] && exec ./bamyan-mac-arm
exec ./bamyan-mac-intel
