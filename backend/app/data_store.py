"""Loads processed CSVs once and keeps them in memory (SQLite later if needed)."""
from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
PROCESSED = ROOT / "data" / "processed"


@lru_cache
def command_area_daily() -> pd.DataFrame:
    return pd.read_csv(PROCESSED / "command_area_daily.csv", parse_dates=["date"])


@lru_cache
def manifest() -> dict:
    return json.loads((PROCESSED / "manifest.json").read_text())
