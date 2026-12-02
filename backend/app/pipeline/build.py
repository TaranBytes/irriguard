"""Build processed, analysis-ready daily series from data/raw.

Run from the repo root:  backend/.venv/bin/python -m backend.app.pipeline.build
Writes data/processed/*.csv and data/processed/manifest.json.
Raw files are never modified.
"""
from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd
import yaml

from .et0 import compute_point_et0

ROOT = Path(__file__).resolve().parents[3]
RAW = ROOT / "data" / "raw"
OUT = ROOT / "data" / "processed"

# From data/qc/QC_REPORT.md: Surat GSOD vs MERRA-2 dew point bias = -3.79 C.
DEW_BIAS_C = 3.79


def _radiation(point: str) -> pd.DataFrame:
    srb = pd.read_csv(RAW / "nasa_power" / f"{point}_srb.csv", parse_dates=["date"])
    syn = pd.read_csv(RAW / "nasa_power" / f"{point}_syn1deg.csv", parse_dates=["date"])
    return pd.concat([srb, syn]).drop_duplicates("date", keep="last").sort_values("date")


def build_et0(points: list[dict]) -> pd.DataFrame:
    frames = []
    for p in points:
        w = pd.read_csv(RAW / "nasa_power" / f"{p['id']}_merra2.csv", parse_dates=["date"])
        r = _radiation(p["id"])
        raw = compute_point_et0(w, r, 0.0)[["date", "et0_mm"]].rename(columns={"et0_mm": "et0_raw_mm"})
        cor = compute_point_et0(w, r, DEW_BIAS_C)
        df = cor.merge(raw, on="date")
        df.insert(0, "point", p["id"])
        frames.append(df)
    return pd.concat(frames, ignore_index=True)


def build_rain() -> pd.DataFrame:
    """IMD gauge-based gridded rain (2000–2025) where available, GPM IMERG after.
    IMERG vs IMD 2001–2025: command box −13 % (annual), catchment box +14 %; monthly r 0.98–0.99."""
    cmd = pd.read_csv(RAW / "imerg" / "imerg_daily_command_boxmean.csv", parse_dates=["date"])
    cat = pd.read_csv(RAW / "imerg" / "imerg_daily_catchment_boxmean.csv", parse_dates=["date"])
    df = cmd.rename(columns={"precip_mm_day_boxmean": "imerg_command_mm"}).merge(
        cat.rename(columns={"precip_mm_day_boxmean": "imerg_catchment_mm"}), on="date", how="outer"
    )
    imd_dir = RAW / "imd"
    if (imd_dir / "imd_rain_command_boxmean.csv").exists():
        for box in ("command", "catchment"):
            imd = pd.read_csv(imd_dir / f"imd_rain_{box}_boxmean.csv", parse_dates=["date"]).rename(columns={"rain_boxmean": f"imd_{box}_mm"})
            df = df.merge(imd, on="date", how="outer")
    else:
        df["imd_command_mm"] = float("nan")
        df["imd_catchment_mm"] = float("nan")
    df["command_rain_mm"] = df["imd_command_mm"].fillna(df["imerg_command_mm"])
    df["catchment_rain_mm"] = df["imd_catchment_mm"].fillna(df["imerg_catchment_mm"])
    df["rain_source"] = df["imd_command_mm"].notna().map({True: "IMD", False: "IMERG"})
    return df[["date", "command_rain_mm", "catchment_rain_mm", "rain_source", "imerg_command_mm", "imd_command_mm"]].sort_values("date").round(3)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    study = yaml.safe_load((ROOT / "data" / "study_area.yaml").read_text())
    et0 = build_et0(study["command_points"])
    et0.to_csv(OUT / "et0_daily_points.csv", index=False, date_format="%Y-%m-%d")

    # Command-area mean (the 4 points sit in 2 MERRA-2 cells; a plain mean is
    # adequate until real zone polygons exist).
    cmd = et0.groupby("date")[["et0_mm", "et0_raw_mm", "tmean_c", "tmax_c", "tmin_c", "rh_pct", "wind2m_ms", "solar_mj"]].mean().round(3).reset_index()
    rain = build_rain()
    daily = cmd.merge(rain, on="date", how="outer").sort_values("date")
    daily.to_csv(OUT / "command_area_daily.csv", index=False, date_format="%Y-%m-%d")

    manifest = {
        "built_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "files": {
            "et0_daily_points.csv": "FAO-56 PM ET0 per command point, dew point bias-corrected (+3.79 C) and raw",
            "command_area_daily.csv": "Command-area mean weather + ET0; rain = IMD gridded (2000–2025), GPM IMERG after",
        },
        "provenance": "derived_from_verified_public_data",
        "sources": ["NASA POWER MERRA-2 / CERES", "IMD gridded rainfall 0.25°", "GPM IMERG via NASA POWER"],
        "et0_range": [str(cmd["date"].min().date()), str(cmd["date"].max().date())],
        "rain_range": [str(rain["date"].min().date()), str(rain["date"].max().date())],
        "dew_bias_correction_c": DEW_BIAS_C,
    }
    (OUT / "manifest.json").write_text(json.dumps(manifest, indent=2))
    print(json.dumps(manifest, indent=2))


if __name__ == "__main__":
    main()
