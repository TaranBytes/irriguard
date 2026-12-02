"""Load data/processed CSVs and zone geometry into PostgreSQL/PostGIS.

Run from the repo root after the pipeline build:
    backend/.venv/bin/python -m backend.app.db.load
Re-runnable: tables are truncated and reloaded.
"""
from __future__ import annotations

import json
from pathlib import Path

from .conn import connect

ROOT = Path(__file__).resolve().parents[3]
PROCESSED = ROOT / "data" / "processed"


def copy_csv(cur, table: str, path: Path) -> None:
    header = path.open().readline().strip()
    with path.open("rb") as f, cur.copy(f"COPY {table} ({header}) FROM STDIN WITH (FORMAT csv, HEADER true)") as cp:
        while chunk := f.read(1 << 16):
            cp.write(chunk)


def main() -> None:
    with connect() as conn, conn.cursor() as cur:
        cur.execute((Path(__file__).parent / "schema.sql").read_text())
        cur.execute("TRUNCATE weather_daily, et0_point_daily, ndvi_zone_daily, zones")
        copy_csv(cur, "weather_daily", PROCESSED / "command_area_daily.csv")
        copy_csv(cur, "et0_point_daily", PROCESSED / "et0_daily_points.csv")
        gj = json.loads((ROOT / "data" / "geo" / "prototype_zones.geojson").read_text())
        for f in gj["features"]:
            p = f["properties"]
            cur.execute(
                "INSERT INTO zones (zone_id, name, status, verified, geom) VALUES (%s, %s, %s, false, ST_SetSRID(ST_GeomFromGeoJSON(%s), 4326))",
                (p["zone_id"], p["name"], p["status"], json.dumps(f["geometry"])),
            )
        ndvi = PROCESSED / "ndvi_zone_daily.csv"
        if ndvi.exists():
            copy_csv(cur, "ndvi_zone_daily", ndvi)
        for t in ("weather_daily", "et0_point_daily", "zones", "ndvi_zone_daily", "reservoir_daily"):
            cur.execute(f"SELECT count(*) FROM {t}")
            print(t, cur.fetchone()[0])


if __name__ == "__main__":
    main()
