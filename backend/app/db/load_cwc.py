"""Load Ukai weekly storage from the CWC bulletins (data/raw/cwc) into reservoir_daily.

gross storage = CWC live storage + 684 MCM dead storage (checked against India-WRIS on 28 overlapping
weeks: level diff 0.007 m, storage diff 689 MCM, sd 27). Only dates NOT already covered by India-WRIS
are inserted. Rows are tagged source='CWC weekly bulletin', provenance='verified'.

    backend/.venv/bin/python -m backend.app.db.load_cwc
"""
from __future__ import annotations

from pathlib import Path

import pandas as pd

from ..models.reservoir import DEAD_STORAGE_MCM
from .conn import connect

CSV = Path(__file__).resolve().parents[3] / "data" / "raw" / "cwc" / "ukai_weekly_cwc_bulletin.csv"


def main() -> None:
    df = pd.read_csv(CSV, parse_dates=["as_on_date"]).drop_duplicates("as_on_date")
    with connect() as conn, conn.cursor() as cur:
        cur.execute("SELECT date FROM reservoir_daily WHERE source = 'India-WRIS (CWC)'")
        have = {r[0] for r in cur.fetchall()}
        cur.execute("DELETE FROM reservoir_daily WHERE source = 'CWC weekly bulletin'")
        rows = [
            (r.as_on_date.date(), float(r.level_m), float(r.live_storage_bcm) * 1000 + DEAD_STORAGE_MCM)
            for r in df.itertuples() if r.as_on_date.date() not in have
        ]
        cur.executemany(
            """INSERT INTO reservoir_daily (date, level_m, live_storage_mcm, source, provenance)
               VALUES (%s, %s, %s, 'CWC weekly bulletin', 'verified') ON CONFLICT (date) DO NOTHING""", rows)
        print(f"Loaded {len(rows)} weekly CWC readings, {min(r[0] for r in rows)} to {max(r[0] for r in rows)}")


if __name__ == "__main__":
    main()
