"""Extract GPM IMERG daily precipitation (0.1 deg) over the Ukai catchment and
command-area boxes.

Source: NASA POWER's IMERG daily Zarr store in the public AWS bucket
s3://nasa-power/imerg (IMERG Final/Late as ingested by POWER). This is the
plan's satellite-rainfall fallback while IMD gridded data (imdpune.gov.in) is
unreachable from the Claude cloud sandbox.

Writes, per box, the untouched grid subset as NetCDF and a plain daily
box-mean CSV (simple unweighted mean of the 0.1 deg cells inside the box).
"""
import json, datetime as dt, pathlib, warnings
import pandas as pd, xarray as xr, s3fs, yaml

warnings.filterwarnings("ignore")
ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / "raw" / "imerg"
OUT.mkdir(parents=True, exist_ok=True)
cfg = yaml.safe_load(open(ROOT / "study_area.yaml"))
PATH = "nasa-power/imerg/temporal/power_imerg_daily_temporal_utc.zarr"
START = "2000-06-01"  # IMERG v07 in POWER starts 1998; plan needs 2000 onward

fs = s3fs.S3FileSystem(anon=True)
ds = xr.open_zarr(s3fs.S3Map(PATH, s3=fs), consolidated=True)
meta = {"source": "GPM IMERG daily via NASA POWER ARD Zarr, s3://" + PATH,
        "retrieved_utc": dt.datetime.utcnow().isoformat(timespec="seconds"),
        "variable": {k: str(ds["IMERG_PRECTOT"].attrs.get(k)) for k in ("long_name", "units", "status", "definition")},
        "global_attrs": {k: str(v) for k, v in ds.attrs.items()},
        "time_standard": "UTC day", "boxes": {}}

for name in ("catchment_box", "command_box"):
    b = cfg[name]
    lat = slice(b["lat_min"], b["lat_max"]) if ds.lat[0] < ds.lat[-1] else slice(b["lat_max"], b["lat_min"])
    sub = ds[["IMERG_PRECTOT"]].sel(lat=lat, lon=slice(b["lon_min"], b["lon_max"]), time=slice(START, None)).load()
    mean = sub["IMERG_PRECTOT"].mean(["lat", "lon"])
    valid = mean.notnull()
    sub = sub.sel(time=sub.time[valid.values])
    tag = name.replace("_box", "")
    sub.to_netcdf(OUT / f"imerg_daily_{tag}_box.nc",
                  encoding={"IMERG_PRECTOT": {"zlib": True, "complevel": 4}})
    df = mean.sel(time=valid).to_dataframe(name="precip_mm_day_boxmean").drop(columns=["lat", "lon"], errors="ignore")
    df.index = pd.to_datetime(df.index).date
    df.index.name = "date"
    df.to_csv(OUT / f"imerg_daily_{tag}_boxmean.csv")
    meta["boxes"][tag] = {"box": b, "cells": [int(sub.sizes["lat"]), int(sub.sizes["lon"])],
                          "first_date": str(df.index.min()), "last_date": str(df.index.max()), "rows": len(df)}
    print(tag, sub.sizes, df.index.min(), df.index.max())

json.dump(meta, open(OUT / "metadata.json", "w"), indent=2)
