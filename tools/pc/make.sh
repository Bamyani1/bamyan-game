#!/bin/sh
# Builds the game and packs it to carry to another computer: sh tools/pc/make.sh <empty folder>. Needs Go. Parts stay under 25 MB, the most that one file may have on its way to a computer.
set -e
here=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$1/game"
to=$(cd "$1" && pwd)
[ -z "$(ls "$to/game")" ] || { echo "$to/game is not empty"; exit 1; }
cd "$here/../.."
[ -n "$BUILT" ] || npm run build
work=$(mktemp -d)
(cd dist && find . -type f | sed 's|^\./||' | LC_ALL=C sort | zip -0 -X -q "$work/game.zip" -@)
split -b 24000000 -d -a 3 "$work/game.zip" "$to/game/game."
rm -r "$work"
cd "$here"
export CGO_ENABLED=0
GOOS=windows GOARCH=amd64 go build -trimpath -ldflags=-s -o "$to/bamyan.exe" . &
GOOS=darwin GOARCH=arm64 go build -trimpath -ldflags=-s -o "$to/bamyan-mac-arm" .
GOOS=darwin GOARCH=amd64 go build -trimpath -ldflags=-s -o "$to/bamyan-mac-intel" .
wait
sed 's/$/\r/' Start-Bamyan.cmd > "$to/Start-Bamyan.cmd"
sed 's/$/\r/' READ-ME.txt > "$to/READ-ME.txt"
cp spare.ps1 Start-Bamyan-Mac.command "$to/"
chmod +x "$to"/bamyan-mac-* "$to/Start-Bamyan-Mac.command"
