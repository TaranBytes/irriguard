"""Stand-ins for what operators actually do, clearly labelled.

1. INFERRED total outflow from Ukai (provenance "inferred"):
       O_t = I_t − ΔS_t − E_t
   with ΔS_t from VERIFIED India-WRIS storage, I_t from the calibrated
   rain-runoff model and E_t from the evaporation model. Smoothed over 7 days
   and clipped at zero. Only on days with verified storage on both ends.

2. SYNTHETIC fixed canal schedule (provenance "synthetic"): the "full design
   allocation" Irriguard is compared against. Canals run at a constant flow from
   15 Oct to 15 Jun and close in the monsoon, sized so one season delivers the
   official annual allocation (3,960 MCM), split between the banks in proportion
   to their design capacities (LBC 120.6, RBC 70.2 m3/s), so neither canal is
   asked for more than it can carry.
       3,960 MCM / 243 days / 0.0864 = 189 m3/s → LBC ~119, RBC ~69 m3/s
   It ignores weather, crop stage and storage, and sits at ~99 % of design
   capacity every day. This is NOT observed practice or department data.
"""
from __future__ import annotations

import numpy as np
import pandas as pd

from .reservoir import ANNUAL_ALLOCATION_MCM, CANAL_CAP_CUMECS, CUMECS_TO_MCM_DAY, evaporation_mcm

SEASON_DAYS = 243
FIXED_TOTAL_CUMECS = ANNUAL_ALLOCATION_MCM / SEASON_DAYS / CUMECS_TO_MCM_DAY
_CAP_TOTAL = sum(CANAL_CAP_CUMECS.values())
FIXED_SCHEDULE = {c: round(min(CANAL_CAP_CUMECS[c], FIXED_TOTAL_CUMECS * CANAL_CAP_CUMECS[c] / _CAP_TOTAL), 1) for c in CANAL_CAP_CUMECS}


def in_season(date: pd.Timestamp) -> bool:
    md = (date.month, date.day)
    return md >= (10, 15) or md <= (6, 15)


def fixed_schedule(date: pd.Timestamp) -> dict[str, float]:
    return dict(FIXED_SCHEDULE) if in_season(pd.Timestamp(date)) else {"lbc": 0.0, "rbc": 0.0}


def inferred_outflow(observed: pd.DataFrame, inflow_mcm: pd.Series, et0: pd.Series) -> pd.DataFrame:
    s = observed.dropna(subset=["live_storage_mcm"]).set_index("date")["live_storage_mcm"].asfreq("D")
    ds = s.diff()  # NaN where either day is missing
    q = inflow_mcm.reindex(s.index)
    e = pd.Series([evaporation_mcm(v, et) if pd.notna(v) and pd.notna(et) else np.nan for v, et in zip(s, et0.reindex(s.index))], index=s.index)
    out = (q - ds - e).rolling(7, min_periods=4, center=True).mean().clip(lower=0)
    df = pd.DataFrame({"date": s.index, "outflow_mcm": out.values})
    df["outflow_cumecs"] = (df["outflow_mcm"] / CUMECS_TO_MCM_DAY).round(1)
    return df.dropna()
