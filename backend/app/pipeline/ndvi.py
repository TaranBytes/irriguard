"""MODIS NDVI (MOD13Q1.061, 250 m, 16-day) per zone → daily crop coefficient.

Input: AppEEARS area statistics in data/raw/appeears/ (request irriguard_ndvi_zones).
aid0001..aid0006 are the six zones A..F in the order of data/geo/prototype_zones.geojson.

Steps
1. Keep composites where at least 50 % of pixels are "good" (pixel reliability 0)
   or "marginal" (1); cloudy composites (mostly monsoon) are dropped.
2. Kc = 1.457 × NDVI − 0.1725, clipped to 0.10–1.30
   (Kamble, Kilic & Hubbard 2013, Remote Sensing 5(4):1588–1602).
   The zone mean NDVI already mixes crops, fallow and non-crop pixels, so this
   Kc describes the whole zone, like the calendar Kc it replaces.
3. Interpolate linearly to daily values. Gaps longer than 48 days stay empty,
   and the demand model falls back to the FAO-56 crop calendar there.

Writes data/processed/ndvi_zone_daily.csv.
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[3]
RAW = ROOT / "data" / "raw" / "appeears"
OUT = ROOT / "data" / "processed"
ZONES = {f"aid000{i + 1}": z for i, z in enumerate("ABCDEF")}
MAX_GAP_DAYS = 48


def ndvi_to_kc(ndvi):
    return np.clip(1.457 * np.asarray(ndvi) - 0.1725, 0.10, 1.30)


def build() -> pd.DataFrame:
    st = pd.read_csv(RAW / "MOD13Q1-061-Statistics.csv", parse_dates=["Date"])
    qa = pd.read_csv(RAW / "MOD13Q1-061-250m-16-days-pixel-reliability-Statistics-QA.csv")
    qa["Date"] = pd.to_datetime(qa["Date"]).dt.tz_localize(None).dt.normalize()
    qa = qa.fillna(0)
    qa["usable_frac"] = (qa["0"] + qa["1"]) / (qa["0"] + qa["1"] + qa["3"]).replace(0, np.nan)
    df = st.merge(qa[["aid", "Date", "usable_frac"]], on=["aid", "Date"], how="left")
    df["zone_id"] = df["aid"].map(ZONES)
    comp = df[["zone_id", "Date", "Mean", "usable_frac"]].rename(columns={"Date": "date", "Mean": "ndvi"})
    good = comp[comp["usable_frac"] >= 0.5]

    frames = []
    for z, g in good.groupby("zone_id"):
        g = g.sort_values("date").set_index("date")
        days = pd.date_range(g.index.min(), g.index.max())
        nd = g["ndvi"].reindex(days).interpolate(limit_area="inside")
        # blank out days inside long gaps between usable composites
        idx = g.index.to_series()
        gap_next = idx.shift(-1) - idx
        for start, gap in gap_next.items():
            if pd.notna(gap) and gap.days > MAX_GAP_DAYS:
                nd.loc[start + pd.Timedelta(days=1): start + gap - pd.Timedelta(days=1)] = np.nan
        frames.append(pd.DataFrame({"date": days, "zone_id": z, "ndvi": nd.values}))
    daily = pd.concat(frames, ignore_index=True)
    daily["kc_ndvi"] = np.where(daily["ndvi"].notna(), ndvi_to_kc(daily["ndvi"].fillna(0)), np.nan)
    daily = daily.round({"ndvi": 4, "kc_ndvi": 3})
    OUT.mkdir(parents=True, exist_ok=True)
    daily.to_csv(OUT / "ndvi_zone_daily.csv", index=False, date_format="%Y-%m-%d")
    comp.to_csv(OUT / "ndvi_zone_composites.csv", index=False, date_format="%Y-%m-%d")
    return daily


if __name__ == "__main__":
    d = build()
    print(len(d), d["date"].min().date(), d["date"].max().date(), "days with Kc:", int(d["kc_ndvi"].notna().sum()))
