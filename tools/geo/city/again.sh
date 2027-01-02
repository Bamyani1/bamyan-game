#!/bin/sh
# All tools for Kabul's streets in their order, after new outlines in byhand.ts, new houses or new measurements: sh tools/geo/city/again.sh [name] [open data]   about 25 minutes for the 95 tiles of Kabul
# Works on a copy and puts it back only when streets and ground came through. Needs numpy, scipy, shapely, pillow, numba, rasterio and npm install. Then look at pictures (tools/qa/survey.mjs) and run tools/qa/city-ways.mjs.
set -e
cd "$(dirname "$0")/../../.."
name=${1:-kabul}; data=${2:-/mnt/project-files/$name/data}; [ -z "$2" ] && [ "$name" = kabul ] && data=/mnt/project-files/kabul/full; tmp=$(mktemp -d); p="python3 -W ignore"
cp -r "public/data/$name" "$tmp/"
$p tools/geo/city/roadform.py "$name" "$tmp"
# each run evens out what the one before left between streets that touch
for _ in 1 2 3 4; do $p tools/geo/city/level.py "$name" "$tmp"; done
cp -r "$tmp/$name/." "public/data/$name/"
rm -r "$tmp"
node tools/geo/city/shops.mjs "$name"
$p tools/geo/city/riverbed.py "$name"
$p tools/geo/city/green.py "$name" public/data "$data"
# goals and bushes of Chaman-e Hozori stand on that ground
if [ "$name" = kabul ]; then node tools/geo/city/hozori.mjs; fi
$p tools/geo/city/map.py "public/data/$name" --farmless
