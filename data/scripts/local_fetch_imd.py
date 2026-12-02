"""RUN THIS ON YOUR OWN LAPTOP, not in the Claude cloud session
(imdpune.gov.in is blocked from the cloud sandbox).

Downloads IMD gridded daily rainfall (0.25 deg) and max/min temperature (1 deg)
with imdlib, then cuts them down to the Ukai catchment and command-area boxes
from data/study_area.yaml so the upload is small.

    pip install imdlib xarray netCDF4 pyyaml pandas
    cd irriguard/data
    python scripts/local_fetch_imd.py

Upload the folder data/raw/imd/ (NOT the big imd_download/ folder) back to the
project. Expect a few hundred MB of temporary downloads.
"""
import datetime as dt, json, pathlib
import imdlib as imd, pandas as pd, yaml

ROOT = pathlib.Path(__file__).resolve().parents[1]
DL = ROOT / "imd_download"          # big raw .grd files, keep locally
OUT = ROOT / "raw" / "imd"
OUT.mkdir(parents=True, exist_ok=True)
cfg = yaml.safe_load(open(ROOT / "study_area.yaml"))
START, END = 2000, dt.date.today().year - 1   # latest full year IMD has published

log = {"source": "IMD Pune gridded data via imdlib " + imd.__version__,
       "retrieved_utc": dt.datetime.utcnow().isoformat(timespec="seconds"), "years": [START, END], "files": {}}
import os
for var in os.environ.get("IMD_VARS", "rain,tmax,tmin").split(","):
    imd.get_data(var, START, END, fn_format="yearwise", file_dir=str(DL))
    ds = imd.open_data(var, START, END, "yearwise", str(DL)).get_xarray()  # sentinels already masked
    da = ds[list(ds.data_vars)[0]]
    for box in ("catchment_box", "command_box"):
        b = cfg[box]
        pad = 0.5 if var != "rain" else 0.0   # 1 deg temperature grid needs a margin
        sub = da.sel(lat=slice(b["lat_min"] - pad, b["lat_max"] + pad), lon=slice(b["lon_min"] - pad, b["lon_max"] + pad))
        tag = box.replace("_box", "")
        sub.to_netcdf(OUT / f"imd_{var}_{tag}_box.nc")
        s = sub.mean(["lat", "lon"]).to_series().rename(f"{var}_boxmean")
        s.index.name = "date"
        s.to_csv(OUT / f"imd_{var}_{tag}_boxmean.csv")
        log["files"][f"{var}_{tag}"] = {"cells": [int(sub.sizes["lat"]), int(sub.sizes["lon"])],
                                        "first": str(s.index.min().date()), "last": str(s.index.max().date()),
                                        "missing_days": int(s.isna().sum())}
        print(var, tag, log["files"][f"{var}_{tag}"])
json.dump(log, open(OUT / "metadata.json", "w"), indent=2)
print("Done. Upload data/raw/imd/ to the Irriguard project.")
