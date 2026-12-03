from __future__ import annotations

from datetime import date
from typing import Optional

from fastapi import APIRouter, Query

from ..data_store import command_area_daily
from ..envelope import envelope

router = APIRouter(prefix="/api/weather", tags=["weather"])
SOURCE = "NASA POWER (MERRA-2, CERES) + IMD gridded rain (GPM IMERG after 2025); ET0 by FAO-56 Penman-Monteith"


def _records(df):
    out = df.copy()
    out["date"] = out["date"].dt.strftime("%Y-%m-%d")
    return out.astype(object).where(out.notna(), None).to_dict(orient="records")


@router.get("/daily")
def daily(start: Optional[date] = None, end: Optional[date] = None, last_days: int = Query(365, le=10000)):
    df = command_area_daily()
    if start or end:
        if start:
            df = df[df["date"] >= str(start)]
        if end:
            df = df[df["date"] <= str(end)]
    else:
        df = df.tail(last_days)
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
