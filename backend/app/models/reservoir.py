"""SIMULATED Ukai reservoir series (stand-in until India-WRIS data is loaded).

Inflow comes from REAL catchment rainfall (IMD gridded, IMERG after 2025) through a simple
rain-runoff model; storage follows a daily mass balance with irrigation
withdrawals from the demand model. Every output is labelled "simulated".

  Q_t   = k·Q_{t-1} + (1-k)·c·P_t·A        (linear-reservoir runoff, MCM/day)
  S_t+1 = S_t + Q_t − R_t − E_t − spill     (live storage, MCM)

Parameters:
  A   = 62,225 km² catchment (1 mm over A = 62.2 MCM)
  live capacity 7,414 MCM and FRL 105.156 m: VERIFIED, India-WRIS (Gujarat agency)
  level–storage curve: cubic fitted to 3,707 observed India-WRIS days (RMSE 0.15 m)
  c = 0.15, k = 0.95, other releases 10 MCM/day (hydropower and non-irrigation):
      CALIBRATED by grid search against observed daily storage 2009–2023, driven
      by IMD gauge-based catchment rain (RMSE 782 MCM ≈ 10.5 % of capacity,
      r = 0.93; mean inflow 10.3 BCM/yr). With IMERG rain it was 1,113 MCM, r = 0.89.
  MDDL 82.30 m: SANDRP Ukai flood report (2006), citing project data
"""
from __future__ import annotations

import numpy as np
import pandas as pd

CATCHMENT_KM2 = 62_225
MCM_PER_MM = CATCHMENT_KM2 / 1000  # 1 mm over the catchment, in MCM
RUNOFF_C = 0.15
RECESSION_K = 0.95
LIVE_CAPACITY_MCM = 7414.0
FRL_M = 105.156
MDDL_M = 82.3
MAX_SURFACE_KM2 = 600.0
MIN_RELEASE_MCM = 1.5  # environmental flow + domestic/industrial supply
OTHER_RELEASE_MCM = 10.0  # hydropower and other non-irrigation releases (calibrated)
# Canal capacities: no published design discharge found, so they are ESTIMATED.
# The annual allocation (3,960 MCM, below) delivered over the irrigation season
# (15 Oct – 15 Jun, 243 days) at ~80 % utilisation needs ~240 m3/s in total.
# Split by command area (right bank 2,275 km2, left bank 1,522 km2; SCET report).
CANAL_CAP_CUMECS = {"lbc": 96.0, "rbc": 144.0}
# Annual allocations (SCET report): Kakrapar LBC+RBC 2.62 Maft = 3,232 MCM; Ukai LBMC 0.59 Maft = 728 MCM.
ANNUAL_ALLOCATION_MCM = 3232 + 728
CUMECS_TO_MCM_DAY = 0.0864

PARAMS = {
    "catchment_km2": CATCHMENT_KM2, "runoff_coefficient": RUNOFF_C, "recession_k": RECESSION_K,
    "live_capacity_mcm": LIVE_CAPACITY_MCM, "frl_m": FRL_M, "mddl_m": MDDL_M,
    "canal_capacity_cumecs": CANAL_CAP_CUMECS, "min_release_mcm_day": MIN_RELEASE_MCM,
    "other_release_mcm_day": 10.0,
    "annual_allocation_mcm": 3960,
    "status": "capacity and FRL verified (India-WRIS); MDDL 82.30 m from SANDRP 2006 report; runoff parameters calibrated on 2009-2023 storage; canal capacities estimated from annual allocation and command areas",
}


LEVEL_CURVE = [0.07285465418397714, -1.2763929414165525, 9.241488945542299, 77.2968631654408]  # level (m) vs storage (BCM), fitted on India-WRIS data


def level_from_storage(s_mcm):
    return np.polyval(LEVEL_CURVE, np.clip(np.asarray(s_mcm, dtype=float), 0, LIVE_CAPACITY_MCM) / 1000)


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
        avail = s + q[d] - evap - MIN_RELEASE_MCM - OTHER_RELEASE_MCM
        irr = max(0.0, min(irr, avail))
        other = min(OTHER_RELEASE_MCM, max(0.0, s + q[d] - evap - MIN_RELEASE_MCM))
        s_new = s + q[d] - evap - MIN_RELEASE_MCM - other - irr
        spill = max(0.0, s_new - LIVE_CAPACITY_MCM)
        s_new = min(max(s_new, 0.0), LIVE_CAPACITY_MCM)
        rows.append((d, s_new, q[d], irr, evap, spill))
        s = s_new
    out = pd.DataFrame(rows, columns=["date", "storage_mcm", "inflow_mcm", "irrigation_mcm", "evap_mcm", "spill_mcm"])
    out["storage_pct"] = (out["storage_mcm"] / LIVE_CAPACITY_MCM * 100).round(2)
    out["level_m"] = level_from_storage(out["storage_mcm"]).round(2)
    out["inflow_cumecs"] = (out["inflow_mcm"] / CUMECS_TO_MCM_DAY).round(1)
    return out.round(3)
