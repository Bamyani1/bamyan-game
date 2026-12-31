#!/bin/zsh
# Builds the whole v3 map from the fixed inputs into public/data. Running it twice gives the same files.
# tools/geo/all3.sh <geo dir> [public/data]     geo dir: cop/ (Copernicus tiles), s2/ (Sentinel-2 windows), fixed/ (the v2 map), build/osm (map data), chm/ (tree heights)
set -e
GEO=${1:?geo dir}; cd ${0:A:h}/../..; OUT=${2:-public/data}; T=tools/geo; F=$GEO/fixed
py() { UV_CACHE_DIR=${UV_CACHE_DIR:-${TMPDIR:-/tmp}/uvc} uv run ${=UVFLAGS} --with numpy --with scipy --with pillow --with shapely --with rasterio --with numba python -I "$@"; }
step() { echo "== $1"; [ -f $T/$1.py ] || { echo "$T/$1.py is missing"; exit 1; }; py $T/$1.py "${@:2}"; }
for f in world.json buildings.json splat_a.png splat_b.png; do cp $F/$f $OUT/$f; done   # every run starts from the same map
step height3 $GEO $OUT
step roads3 $GEO/build/osm $OUT
step buildings3 $GEO/build/osm $OUT
step cover3 $GEO $OUT
step plots4 $OUT
step trees3 $GEO $OUT
step jui4 $OUT
step riverbed4 $OUT
step channels5 $OUT
[ $OUT != public/data ] || py tools/pack/pictures.py cover   # splat_a.webp and splat_b_0..2.webp are what the game loads
(cd $OUT && shasum height.bin far_height.bin far_color.jpg world.json buildings.json splat_a.png splat_b.png macro.jpg trees.bin)
