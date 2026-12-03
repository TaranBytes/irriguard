"""Data access. Reads from PostgreSQL/PostGIS (DATABASE_URL, default postgresql:///irriguard).

Daily weather is small (~10k rows), so it is read once and cached in memory.
"""
from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path

import pandas as pd

from .db.conn import connect

ROOT = Path(__file__).resolve().parents[2]
PROCESSED = ROOT / "data" / "processed"


@lru_cache
def command_area_daily() -> pd.DataFrame:
    with connect() as conn, conn.cursor() as cur:
        cur.execute("SELECT * FROM weather_daily ORDER BY date")
        cols = [d.name for d in cur.description]
        df = pd.DataFrame(cur.fetchall(), columns=cols)
    df["date"] = pd.to_datetime(df["date"])
    num = [c for c in cols if c not in ("date", "rain_source")]
    df[num] = df[num].astype(float)
    return df


def zones_geojson() -> dict:
    with connect() as conn, conn.cursor() as cur:
        cur.execute(
            """SELECT zone_id, name, status, verified,
                      round((ST_Area(geom::geography) / 10000)::numeric, 0) AS area_ha,
                      ST_AsGeoJSON(geom, 5)
               FROM zones ORDER BY zone_id"""
        )
        feats = [
            {
                "type": "Feature",
                "properties": {"zone_id": z, "name": n, "status": s, "verified": v, "area_ha": float(a)},
                "geometry": json.loads(g),
            }
            for z, n, s, v, a, g in cur.fetchall()
        ]
    return {"type": "FeatureCollection", "features": feats}


@lru_cache
def manifest() -> dict:
    return json.loads((PROCESSED / "manifest.json").read_text())


@lru_cache
def reservoir_observed() -> pd.DataFrame:
    """Verified Ukai daily level/storage from India-WRIS and weekly CWC bulletins (empty if not loaded)."""
    with connect() as conn, conn.cursor() as cur:
        cur.execute("SELECT date, level_m, live_storage_mcm, source FROM reservoir_daily WHERE provenance = 'verified' ORDER BY date")
        df = pd.DataFrame(cur.fetchall(), columns=["date", "level_m", "live_storage_mcm", "source"])
    df["date"] = pd.to_datetime(df["date"])
    df[["level_m", "live_storage_mcm"]] = df[["level_m", "live_storage_mcm"]].astype(float)
    return df


@lru_cache
def ndvi_kc() -> pd.DataFrame:
    """Daily NDVI-derived Kc per zone (MODIS MOD13Q1, Kamble et al. 2013)."""
    with connect() as conn, conn.cursor() as cur:
        cur.execute("SELECT zone_id, date, ndvi, kc_ndvi FROM ndvi_zone_daily WHERE kc_ndvi IS NOT NULL ORDER BY zone_id, date")
        df = pd.DataFrame(cur.fetchall(), columns=["zone_id", "date", "ndvi", "kc_ndvi"])
    df["date"] = pd.to_datetime(df["date"])
    df[["ndvi", "kc_ndvi"]] = df[["ndvi", "kc_ndvi"]].astype(float)
    return df
