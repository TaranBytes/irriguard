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
    num = [c for c in cols if c != "date"]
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
