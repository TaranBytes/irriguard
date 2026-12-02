"""Today mode: recent weather and 16-day forecast (Open-Meteo), cached in data/processed.

The cache is rebuilt by `python -m backend.app.pipeline.openmeteo` or by `refresh()`. When offline the
app keeps using the cached files and says how old they are.
"""
from __future__ import annotations

import datetime as dt
import json
from functools import lru_cache
from pathlib import Path

import pandas as pd

PROC = Path(__file__).resolve().parents[3] / "data" / "processed"


@lru_cache
def frame() -> pd.DataFrame:
    p = PROC / "live_weather.csv"
    if not p.exists():
        return pd.DataFrame(columns=["date", "kind", "et0_mm", "command_rain_mm", "catchment_rain_mm", "rain_source"])
    return pd.read_csv(p, parse_dates=["date"])


@lru_cache
def meta() -> dict:
    p = PROC / "live_meta.json"
    return json.loads(p.read_text()) if p.exists() else {}


def today() -> pd.Timestamp | None:
    m = meta()
    return pd.Timestamp(m["today"]) if m.get("today") else None


def observed() -> pd.DataFrame:
    f = frame()
    return f[f["kind"] == "observed"]


def forecast_rows(date: pd.Timestamp, horizon: int) -> pd.DataFrame | None:
    """Forecast rows for date+1..date+horizon, only when `date` is today."""
    t = today()
    if t is None or date != t:
        return None
    f = frame()
    f = f[(f["date"] > date) & (f["date"] <= date + pd.Timedelta(days=horizon))]
    return f if len(f) == horizon else None


def status() -> dict:
    m = dict(meta())
    cal = PROC / "openmeteo_calibration.json"
    m["calibration"] = json.loads(cal.read_text()) if cal.exists() else None
    if m.get("built_utc"):
        age = dt.datetime.utcnow() - dt.datetime.fromisoformat(m["built_utc"])
        m["age_hours"] = round(age.total_seconds() / 3600, 1)
    return m


def refresh() -> dict:
    """Re-download from Open-Meteo (needs internet). Keeps the cache if the download fails."""
    from ..pipeline import openmeteo
    try:
        openmeteo.build()
    except Exception as e:  # noqa: BLE001
        return {"ok": False, "error": str(e)[:200], **status()}
    frame.cache_clear()
    meta.cache_clear()
    from . import decision
    decision.clear_caches()
    return {"ok": True, **status()}
