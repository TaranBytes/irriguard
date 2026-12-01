"""Load an India-WRIS reservoir download (CSV or Excel) for Ukai into reservoir_daily.

Usage (repo root):
    backend/.venv/bin/python -m backend.app.db.load_wris data/raw/india_wris/<file>[ <file> ...]

Column names on India-WRIS exports vary, so columns are matched by keyword:
date, level, live storage, inflow, outflow. Storage in BCM is converted to MCM.
Rows are tagged provenance='verified', source='India-WRIS (CWC)'. The original
files stay untouched in data/raw/india_wris/.
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

import pandas as pd

from .conn import connect


def _read(path: Path) -> pd.DataFrame:
    if path.suffix.lower() in (".xls", ".xlsx"):
        df = pd.read_excel(path)
    else:
        df = pd.read_csv(path)
    # some exports put a title row above the header: find the row that mentions a date
    if not any("date" in str(c).lower() for c in df.columns):
        for i in range(min(10, len(df))):
            if any("date" in str(v).lower() for v in df.iloc[i].values):
                df.columns = df.iloc[i].astype(str)
                df = df.iloc[i + 1 :]
                break
    return df


def _pick(cols, *keys, avoid=()):
    for c in cols:
        lc = re.sub(r"\s+", " ", str(c).lower())
        if all(k in lc for k in keys) and not any(a in lc for a in avoid):
            return c
    return None


def normalise(df: pd.DataFrame) -> pd.DataFrame:
    cols = list(df.columns)
    name_col = _pick(cols, "reservoir") or _pick(cols, "name")
    if name_col is not None:
        df = df[df[name_col].astype(str).str.contains("ukai", case=False, na=False)]
    date_c = _pick(cols, "date")
    level_c = _pick(cols, "level", avoid=("frl", "full", "mddl"))
    stor_c = _pick(cols, "current", "storage") or _pick(cols, "live", "storage", avoid=("frl", "capacity"))
    in_c = _pick(cols, "inflow")
    out_c = _pick(cols, "outflow")
    if date_c is None or stor_c is None:
        raise SystemExit(f"Could not find date/storage columns in {cols}")
    out = pd.DataFrame({"date": pd.to_datetime(df[date_c], dayfirst=True, errors="coerce")})
    stor = pd.to_numeric(df[stor_c], errors="coerce")
    if "bcm" in str(stor_c).lower() or stor.max() < 50:  # BCM values are single digits
        stor = stor * 1000
    out["live_storage_mcm"] = stor.values
    out["level_m"] = pd.to_numeric(df[level_c], errors="coerce").values if level_c is not None else None
    out["inflow_cumecs"] = pd.to_numeric(df[in_c], errors="coerce").values if in_c is not None else None
    out["outflow_cumecs"] = pd.to_numeric(df[out_c], errors="coerce").values if out_c is not None else None
    return out.dropna(subset=["date"]).drop_duplicates("date").sort_values("date")


def main(paths: list[str]) -> None:
    frames = [normalise(_read(Path(p))) for p in paths]
    df = pd.concat(frames).drop_duplicates("date").sort_values("date")
    with connect() as conn, conn.cursor() as cur:
        cur.execute("DELETE FROM reservoir_daily WHERE source = 'India-WRIS (CWC)'")
        cur.executemany(
            """INSERT INTO reservoir_daily (date, level_m, live_storage_mcm, inflow_cumecs, outflow_cumecs, source, provenance)
               VALUES (%s, %s, %s, %s, %s, 'India-WRIS (CWC)', 'verified')
               ON CONFLICT (date) DO UPDATE SET level_m = EXCLUDED.level_m, live_storage_mcm = EXCLUDED.live_storage_mcm,
                 inflow_cumecs = EXCLUDED.inflow_cumecs, outflow_cumecs = EXCLUDED.outflow_cumecs,
                 source = EXCLUDED.source, provenance = EXCLUDED.provenance""",
            [(r.date.date(), _f(r.level_m), _f(r.live_storage_mcm), _f(r.inflow_cumecs), _f(r.outflow_cumecs)) for r in df.itertuples()],
        )
    print(f"Loaded {len(df)} days, {df['date'].min().date()} to {df['date'].max().date()}; "
          f"storage {df['live_storage_mcm'].min():.0f}–{df['live_storage_mcm'].max():.0f} MCM")


def _f(v):
    return None if v is None or pd.isna(v) else float(v)


if __name__ == "__main__":
    main(sys.argv[1:])
