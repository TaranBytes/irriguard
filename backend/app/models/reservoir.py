"""SIMULATED Ukai reservoir series (stand-in until India-WRIS data is loaded).

Inflow comes from REAL catchment rainfall (GPM IMERG) through a simple
rain-runoff model; storage follows a daily mass balance with irrigation
withdrawals from the demand model. Every output is labelled "simulated".

  Q_t   = k·Q_{t-1} + (1-k)·c·P_t·A        (linear-reservoir runoff, MCM/day)
  S_t+1 = S_t + Q_t − R_t − E_t − spill     (live storage, MCM)

Parameters are reference values for the prototype, not calibrated:
  A   = 62,225 km² catchment (1 mm over A = 62.2 MCM)
  c   = 0.22 runoff coefficient (gives ~14 BCM/yr mean inflow)
  k   = 0.93 recession constant
  live capacity 6,600 MCM, FRL 105.2 m, MDDL 82.3 m (demo reference values)
"""
from __future__ import annotations

import numpy as np
import pandas as pd

CATCHMENT_KM2 = 62_225
MCM_PER_MM = CATCHMENT_KM2 / 1000  # 1 mm over the catchment, in MCM
RUNOFF_C = 0.22
RECESSION_K = 0.93
LIVE_CAPACITY_MCM = 6600.0
FRL_M = 105.2
MDDL_M = 82.3
MAX_SURFACE_KM2 = 600.0
MIN_RELEASE_MCM = 1.5  # environmental flow + domestic/industrial supply
CANAL_CAP_CUMECS = {"lbc": 110.0, "rbc": 70.0}  # demo reference split of 180 m3/s
CUMECS_TO_MCM_DAY = 0.0864

PARAMS = {
    "catchment_km2": CATCHMENT_KM2, "runoff_coefficient": RUNOFF_C, "recession_k": RECESSION_K,
    "live_capacity_mcm": LIVE_CAPACITY_MCM, "frl_m": FRL_M, "mddl_m": MDDL_M,
    "canal_capacity_cumecs": CANAL_CAP_CUMECS, "min_release_mcm_day": MIN_RELEASE_MCM,
    "status": "demo reference values, not verified",
}


def level_from_storage(s_mcm):
    frac = np.clip(np.asarray(s_mcm) / LIVE_CAPACITY_MCM, 0, 1)
    return MDDL_M + (FRL_M - MDDL_M) * frac ** 0.6


def evaporation_mcm(s_mcm: float, et0_mm: float) -> float:
    area = MAX_SURFACE_KM2 * (max(s_mcm, 0) / LIVE_CAPACITY_MCM) ** 0.7
    return area * 1.1 * et0_mm / 1000  # open-water ≈ 1.1 × ET0


def inflow_series(weather: pd.DataFrame) -> pd.Series:
    p = weather["catchment_rain_mm"].fillna(0).to_numpy()
    q = np.empty_like(p)
    prev = 0.0
    for i, v in enumerate(p):
        prev = RECESSION_K * prev + (1 - RECESSION_K) * RUNOFF_C * v * MCM_PER_MM
        q[i] = prev
    return pd.Series(q, index=weather["date"])


def simulate(weather: pd.DataFrame, demand_total_mcm: pd.Series, start_pct: float = 0.35) -> pd.DataFrame:
    """Daily storage when irrigation demand is released as asked (capped by canals)."""
    w = weather.set_index("date")
    q = inflow_series(weather)
    cap_mcm = sum(CANAL_CAP_CUMECS.values()) * CUMECS_TO_MCM_DAY
    clim_et0 = w["et0_mm"].groupby(w.index.dayofyear).mean()
    s = LIVE_CAPACITY_MCM * start_pct
    rows = []
    for d in w.index:
        et0 = w.at[d, "et0_mm"]
        if np.isnan(et0):
            et0 = clim_et0.get(d.dayofyear, 4.5)
        irr = min(float(demand_total_mcm.get(d, 0.0)), cap_mcm)
        evap = evaporation_mcm(s, et0)
        avail = s + q[d] - evap - MIN_RELEASE_MCM
        irr = max(0.0, min(irr, avail))
        s_new = s + q[d] - evap - MIN_RELEASE_MCM - irr
        spill = max(0.0, s_new - LIVE_CAPACITY_MCM)
        s_new = min(max(s_new, 0.0), LIVE_CAPACITY_MCM)
        rows.append((d, s_new, q[d], irr, evap, spill))
        s = s_new
    out = pd.DataFrame(rows, columns=["date", "storage_mcm", "inflow_mcm", "irrigation_mcm", "evap_mcm", "spill_mcm"])
    out["storage_pct"] = (out["storage_mcm"] / LIVE_CAPACITY_MCM * 100).round(2)
    out["level_m"] = level_from_storage(out["storage_mcm"]).round(2)
    out["inflow_cumecs"] = (out["inflow_mcm"] / CUMECS_TO_MCM_DAY).round(1)
    return out.round(3)
