from __future__ import annotations

from datetime import date
from typing import Optional

import pandas as pd
from fastapi import APIRouter, Query

from ..data_store import command_area_daily
from ..envelope import envelope
from ..services import live

router = APIRouter(prefix="/api/weather", tags=["weather"])
SOURCE = "NASA POWER (MERRA-2, CERES) + IMD gridded rain (GPM IMERG after 2025); ET0 by FAO-56 Penman-Monteith"


def _records(df):
    out = df.copy()
    out["date"] = out["date"].dt.strftime("%Y-%m-%d")
    return out.astype(object).where(out.notna(), None).to_dict(orient="records")


def _with_recent(df: pd.DataFrame) -> pd.DataFrame:
    """NASA POWER ET0 stops before today. After its last day, use the cached Open-Meteo observed days
    (never forecast days), the same switch the decision service makes."""
    cut = df.loc[df["et0_mm"].notna(), "date"].max()
    base = df.assign(et0_source=df["et0_mm"].notna().map({True: "NASA POWER", False: None}))
    obs = live.observed()
    obs = obs[obs["date"] > cut]
    if obs.empty:
        return base
    cols = ["date", "et0_mm", "tmax_c", "tmin_c", "command_rain_mm", "catchment_rain_mm", "rain_source"]
    ext = obs[cols].assign(et0_source="Open-Meteo")
    # keep any database days that the live cache does not cover
    keep = base[~base["date"].isin(ext["date"])]
    return pd.concat([keep, ext], ignore_index=True).sort_values("date")


@router.get("/daily")
def daily(start: Optional[date] = None, end: Optional[date] = None, last_days: int = Query(365, le=10000)):
    df = _with_recent(command_area_daily())
    if start or end:
        if start:
            df = df[df["date"] >= str(start)]
        if end:
            df = df[df["date"] <= str(end)]
    else:
        df = df.tail(last_days)
    if (df["et0_source"] == "Open-Meteo").any():
        return envelope(_records(df), "model", SOURCE + "; recent days from Open-Meteo, calibrated to our series")
    return envelope(_records(df), "verified", SOURCE)


@router.get("/climatology")
def climatology():
    """Day-of-year means 2001-2025: the 'normal' to compare a season against."""
    df = command_area_daily()
    df = df[df["date"].dt.year.between(2001, 2025)]
    g = df.groupby(df["date"].dt.month)[["et0_mm", "command_rain_mm", "catchment_rain_mm", "tmean_c"]].mean().round(2)
    g.index.name = "month"
    return envelope(g.reset_index().to_dict(orient="records"), "verified", SOURCE, period="2001-2025")


@router.get("/annual")
def annual():
    df = command_area_daily()
    df = df[df["date"].dt.year.between(2001, 2025)]
    g = df.groupby(df["date"].dt.year)[["et0_mm", "command_rain_mm", "catchment_rain_mm"]].sum().round(0)
    g.index.name = "year"
    return envelope(g.reset_index().to_dict(orient="records"), "verified", SOURCE)
