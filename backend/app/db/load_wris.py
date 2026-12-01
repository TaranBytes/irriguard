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
    if not any(str(c).strip().lower() == "date" for c in df.columns):
        for i in range(min(15, len(df))):
            if any(str(v).strip().lower() == "date" for v in df.iloc[i].values):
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
    date_c = next((c for c in cols if str(c).strip().lower() == "date"), None) or _pick(cols, "date")
    level_c = _pick(cols, "level", avoid=("frl", "full", "mddl"))
    stor_c = _pick(cols, "current", "storage") or _pick(cols, "live", "storage", avoid=("frl", "capacity"))
    in_c = _pick(cols, "inflow")
    out_c = _pick(cols, "outflow")
    if stor_c is None:
        stor_c = _pick(cols, "storage", avoid=("cap",))
    if date_c is None or stor_c is None:
        raise SystemExit(f"Could not find date/storage columns in {cols}")
    raw_dates = df[date_c].astype(str).str.strip()
    iso = raw_dates.str.match(r"^\d{4}-\d{2}-\d{2}").mean() > 0.5
    out = pd.DataFrame({"date": pd.to_datetime(raw_dates, dayfirst=not iso, errors="coerce", format="%Y-%m-%d" if iso else None)})
    stor = pd.to_numeric(df[stor_c], errors="coerce")
    if "bcm" in str(stor_c).lower() or stor.max() < 50:  # BCM values are single digits
        stor = stor * 1000
    out["live_storage_mcm"] = stor.values
    out["level_m"] = pd.to_numeric(df[level_c], errors="coerce").values if level_c is not None else None
    out["inflow_cumecs"] = pd.to_numeric(df[in_c], errors="coerce").values if in_c is not None else None
    out["outflow_cumecs"] = pd.to_numeric(df[out_c], errors="coerce").values if out_c is not None else None
    # QC: India-WRIS writes 0 storage on days with no reading (level blank) -> missing.
    no_reading = out["level_m"].isna() & (out["live_storage_mcm"].fillna(0) <= 0) if level_c is not None else out["live_storage_mcm"].fillna(0) <= 0
    out.loc[no_reading, "live_storage_mcm"] = None
    # QC: physically impossible levels (e.g. a 329.84 m typo against FRL 105.16 m)
    if level_c is not None:
        bad = (out["level_m"] < 60) | (out["level_m"] > 110)
        out.loc[bad, "level_m"] = None
    out = out.dropna(subset=["date"]).dropna(subset=["live_storage_mcm", "level_m"], how="all")
    return out.drop_duplicates("date").sort_values("date")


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
