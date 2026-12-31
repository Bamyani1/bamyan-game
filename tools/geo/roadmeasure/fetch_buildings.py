"""Overture house outlines of the box, the same release tools/geo/city/fetch.py uses."""
import sys, math, os, duckdb
from urllib.parse import urlsplit
from pathlib import Path
S = Path(sys.argv[1]); la, lo = 34.54224, 69.10934
mx, mz = 111320 * math.cos(math.radians(la)), 110940
W, E = lo - 150 / mx, lo + (8192 + 150) / mx
N, So = la + 150 / mz, la - (6144 + 150) / mz
db = duckdb.connect(config={"extension_directory": str(S / "duckext")})
px = os.environ.pop("http_proxy", "") or os.environ.pop("HTTP_PROXY", "")
for k in ("http_proxy", "HTTP_PROXY", "https_proxy", "HTTPS_PROXY"): os.environ.pop(k, None)
if px:
    u = urlsplit(px); db.execute(f"SET http_proxy='{u.hostname}:{u.port}'; SET http_proxy_username='{u.username}'; SET http_proxy_password='{u.password}'")
db.execute("INSTALL httpfs; LOAD httpfs; INSTALL spatial; LOAD spatial; SET s3_region='us-west-2'; SET s3_access_key_id=''; SET s3_secret_access_key=''; SET s3_session_token=''")
db.execute(f"COPY (SELECT id, ST_AsWKB(geometry) g, height, num_floors, class FROM read_parquet('s3://overturemaps-us-west-2/release/2026-12-16.0/theme=buildings/type=building/*') WHERE bbox.xmin < {E} AND bbox.xmax > {W} AND bbox.ymin < {N} AND bbox.ymax > {So} ORDER BY id) TO '{S / 'data' / 'building.parquet'}' (FORMAT parquet, COMPRESSION zstd)")
print(db.execute(f"SELECT count(*) FROM '{S / 'data' / 'building.parquet'}'").fetchone()[0], "buildings")
