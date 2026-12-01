"""Extract NASA POWER daily point series for the Irriguard command-area points.

Source: NASA POWER Analysis-Ready Data (ARD) Zarr stores in the public AWS
bucket s3://nasa-power (the same data the power.larc.nasa.gov API serves;
the API host itself is blocked from the Claude cloud sandbox, the bucket is not).
Values are taken from the nearest grid cell, unchanged. Output goes to
data/raw/nasa_power/<point>_<collection>.csv plus a metadata JSON.
"""
import json, datetime as dt, pathlib, warnings
import numpy as np, pandas as pd, xarray as xr, s3fs, yaml

warnings.filterwarnings("ignore")
ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / "raw" / "nasa_power"
OUT.mkdir(parents=True, exist_ok=True)
cfg = yaml.safe_load(open(ROOT / "study_area.yaml"))

START = "2000-01-01"
COLLECTIONS = {
    # collection: (zarr path, variables)
    "merra2": ("nasa-power/merra2/temporal/power_merra2_daily_temporal_lst.zarr",
               ["T2M", "T2M_MAX", "T2M_MIN", "T2MDEW", "RH2M", "QV2M", "WS2M", "WS10M",
                "PS", "PRECTOTCORR", "GWETTOP", "GWETROOT", "EVPTRNS"]),
    "srb": ("nasa-power/srb/temporal/power_srb_daily_temporal_lst.zarr",
            ["ALLSKY_SFC_SW_DWN", "CLRSKY_SFC_SW_DWN", "ALLSKY_SFC_LW_DWN", "TOA_SW_DWN"]),
    "syn1deg": ("nasa-power/syn1deg/temporal/power_syn1deg_daily_temporal_lst.zarr",
                ["ALLSKY_SFC_SW_DWN", "CLRSKY_SFC_SW_DWN", "ALLSKY_SFC_LW_DWN", "TOA_SW_DWN"]),
}

fs = s3fs.S3FileSystem(anon=True)
meta = {"source": "NASA POWER ARD Zarr, s3://nasa-power (https://nasa-power.s3.amazonaws.com)",
        "docs": "https://power.larc.nasa.gov/docs/",
        "retrieved_utc": dt.datetime.utcnow().isoformat(timespec="seconds"),
        "method": "nearest grid cell to each point, values unchanged; days with no data dropped from the end",
        "time_standard": "LST (local solar time) daily",
        "collections": {}}

for coll, (path, vars_) in COLLECTIONS.items():
    ds = xr.open_zarr(s3fs.S3Map(path, s3=fs), consolidated=True)
    vars_ = [v for v in vars_ if v in ds]
    meta["collections"][coll] = {
        "zarr": "s3://" + path,
        "grid_resolution_deg": [round(float(abs(ds.lat[1] - ds.lat[0])), 4), round(float(abs(ds.lon[1] - ds.lon[0])), 4)],
        "global_attrs": {k: str(v) for k, v in ds.attrs.items()},
        "variables": {v: {k: str(ds[v].attrs.get(k)) for k in ("long_name", "units", "status", "definition")} for v in vars_},
        "points": {}}
    for p in cfg["command_points"]:
        sub = ds[vars_].sel(lat=p["lat"], lon=p["lon"], method="nearest").sel(time=slice(START, None)).load()
        df = sub.to_dataframe().drop(columns=["lat", "lon"], errors="ignore")
        df = df.dropna(how="all")  # store has placeholder days up to 2029
        df.index = pd.to_datetime(df.index).date
        df.index.name = "date"
        f = OUT / f"{p['id']}_{coll}.csv"
        df.to_csv(f)
        meta["collections"][coll]["points"][p["id"]] = {
            "requested": [p["lat"], p["lon"]],
            "grid_cell_centre": [float(sub.lat), float(sub.lon)],
            "first_date": str(df.index.min()), "last_date": str(df.index.max()), "rows": len(df)}
        print(coll, p["id"], len(df), df.index.min(), df.index.max())

json.dump(meta, open(OUT / "metadata.json", "w"), indent=2)
