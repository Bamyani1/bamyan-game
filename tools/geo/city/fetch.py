# Open data of one city into <work>/raw: Overture (open map and Microsoft outlines), Copernicus heights, the canopy map. Files that are there stay.
# Overture is read straight from its public bucket: only the pieces of the big files that touch the city are sent.
import urllib.request
from pathlib import Path
import duckdb, rasterio
from rasterio.warp import transform_bounds
from rasterio.windows import from_bounds

RELEASE = "2026-12-16.0"
WANT = {  # name: (theme, type, columns)
    "building": ("buildings", "building", "id, ST_AsText(geometry) g, height, num_floors, subtype, class, sources[1].dataset src"),
    "segment": ("transportation", "segment", "id, ST_AsText(geometry) g, subtype, class, subclass, connectors, road_flags, road_surface, access_restrictions, sources[1].record_id rec"),
    "water": ("base", "water", "id, ST_AsText(geometry) g, subtype, class, sources[1].record_id rec"),
    "infrastructure": ("base", "infrastructure", "id, ST_AsText(geometry) g, subtype, class, height"),
    "land_use": ("base", "land_use", "id, ST_AsText(geometry) g, subtype, class")}
COP = "https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_{0}_DEM/Copernicus_DSM_COG_10_{0}_DEM.tif"
CHM = "/vsicurl/https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/chm/{0}.tif"
WSF = "/vsicurl/https://download.geoservice.dlr.de/WSF3D/files/global/WSF3D_V02_BuildingHeight.tif"

def window(src: str, box: tuple, out: Path) -> None:
    """the part of a big picture on the net that lies in the box (west, south, east, north)"""
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR"), rasterio.open(src) as r:
        w = from_bounds(*transform_bounds("EPSG:4326", r.crs, *box), r.transform).round_offsets().round_lengths(); a = r.read(1, window=w)
        p = dict(driver="GTiff", dtype=a.dtype, count=1, width=a.shape[1], height=a.shape[0], crs=r.crs, transform=r.window_transform(w), compress="deflate")
    with rasterio.open(out, "w", **p) as o: o.write(a, 1)

def fetch(raw: Path, city: dict, box: tuple) -> None:
    raw.mkdir(parents=True, exist_ok=True); db = None
    for name, (theme, typ, cols) in WANT.items():
        if (f := raw / f"{name}.parquet").exists(): continue
        if db is None: db = duckdb.connect(); db.execute("INSTALL httpfs; LOAD httpfs; INSTALL spatial; LOAD spatial; SET s3_region='us-west-2'; SET s3_access_key_id=''; SET s3_secret_access_key=''; SET s3_session_token=''")
        db.execute(f"COPY (SELECT {cols} FROM read_parquet('s3://overturemaps-us-west-2/release/{RELEASE}/theme={theme}/type={typ}/*') WHERE bbox.xmin < {box[2]} AND bbox.xmax > {box[0]} AND bbox.ymin < {box[3]} AND bbox.ymax > {box[1]} ORDER BY id) TO '{f}' (FORMAT parquet, COMPRESSION zstd)")
        print("fetched", f.name, db.execute(f"SELECT count(*) FROM '{f}'").fetchone()[0], flush=True)
    for n in city["far_dem"]:
        if not (f := raw / f"{n}.tif").exists(): urllib.request.urlretrieve(COP.format(n), f.with_suffix(".part")); f.with_suffix(".part").rename(f); print("fetched", f.name, flush=True)
    if not (f := raw / "canopy.tif").exists(): window(CHM.format(city["canopy"]), box, f); print("fetched", f.name, flush=True)
    if not (f := raw / "wsf3d.tif").exists(): window(WSF, box, f); print("fetched", f.name, flush=True)
