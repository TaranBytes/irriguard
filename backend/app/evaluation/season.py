"""Replay one irrigation season: Irriguard vs the fixed canal schedule.

Both policies start from the same VERIFIED Ukai storage on the first day and
face the same real weather, the same satellite-based crop demand and the same
modelled inflow. Each day:
  - Irriguard: re-solves its 10-day plan and applies day 1 (receding horizon).
  - Fixed schedule: releases the synthetic constant flow (see models/baseline.py).
Water reaching each canal is shared between its zones in proportion to demand;
anything above demand is counted as excess (spill to drains / overwatering).

Usage: backend/.venv/bin/python -m backend.app.evaluation.season 2022-10-15 2023-06-15
Writes data/processed/eval_<start>_<end>.csv and .json
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

from ..data_store import reservoir_observed
from ..models.baseline import fixed_schedule
from ..models.crops import ZONE_CANAL
from ..models.reservoir import (
    CUMECS_TO_MCM_DAY, DEAD_STORAGE_MCM, GROSS_CAPACITY_MCM, LIVE_CAPACITY_MCM, MIN_RELEASE_MCM, OTHER_RELEASE_MCM, evaporation_mcm, inflow_series,
)
from ..services import decision as svc

ROOT = Path(__file__).resolve().parents[3]


def deliver(release: dict[str, float], demand: dict[str, float]) -> tuple[dict[str, float], float]:
    """Share each canal's water among its zones by demand; return supplied per zone and excess."""
    supplied, excess = {}, 0.0
    for c in ("lbc", "rbc"):
        zs = [z for z in demand if ZONE_CANAL[z] == c]
        d = sum(demand[z] for z in zs)
        vol = release.get(c, 0.0) * CUMECS_TO_MCM_DAY
        for z in zs:
            supplied[z] = min(demand[z], vol * (demand[z] / d)) if d > 0 else 0.0
        excess += max(0.0, vol - d)
    return supplied, excess


def run(start: str, end: str, hedge: float = 1.1) -> dict:
    days = pd.date_range(start, end)
    w = svc.weather().set_index("date")
    q = inflow_series(svc.weather())
    dh = svc.demand_history("ndvi")
    obs = reservoir_observed().dropna(subset=["live_storage_mcm"]).set_index("date")["live_storage_mcm"]
    s0 = float(obs.loc[:days[0]].iloc[-1])
    readings = reservoir_observed().dropna(subset=["live_storage_mcm"]).set_index("date")
    s0_source = "CWC weekly bulletin" if str(readings.loc[:days[0], "source"].iloc[-1]).startswith("CWC") else "India-WRIS"
    floor = DEAD_STORAGE_MCM  # nothing below the dead level can be released
    state = {"irriguard": s0, "fixed": s0}
    prev_rel = {"lbc": 0.0, "rbc": 0.0}  # canals start the season closed
    rows = []
    for d in days:
        dem = dh[dh["date"] == d].set_index("zone_id")["gross_mcm"].to_dict()
        et0 = float(w.at[d, "et0_mm"])
        for pol in ("irriguard", "fixed"):
            s = state[pol]
            if pol == "irriguard":
                rec = svc.decide(str(d.date()), hedge=hedge, storage_pct=(s - DEAD_STORAGE_MCM) / LIVE_CAPACITY_MCM * 100, prev_release=prev_rel)["recommendation"]["by_canal_cumecs"]
            else:
                rec = fixed_schedule(d)
            evap = evaporation_mcm(s, et0)
            avail = max(0.0, s + q[d] - evap - MIN_RELEASE_MCM - OTHER_RELEASE_MCM - floor)
            want = (rec["lbc"] + rec["rbc"]) * CUMECS_TO_MCM_DAY
            if want > avail and want > 0:  # physically cannot release below the floor
                k = avail / want
                rec = {c: v * k for c, v in rec.items()}
            if pol == "irriguard":
                prev_rel = dict(rec)
            sup, excess = deliver(rec, dem)
            released = (rec["lbc"] + rec["rbc"]) * CUMECS_TO_MCM_DAY
            s_new = min(GROSS_CAPACITY_MCM, s + q[d] - evap - MIN_RELEASE_MCM - OTHER_RELEASE_MCM - released)
            state[pol] = max(0.0, s_new)
            rows.append({
                "date": d.date().isoformat(), "policy": pol, "release_cumecs": round(released / CUMECS_TO_MCM_DAY, 1),
                "released_mcm": round(released, 3), "demand_mcm": round(sum(dem.values()), 3),
                "supplied_mcm": round(sum(sup.values()), 3), "excess_mcm": round(excess, 3),
                "storage_mcm": round(state[pol], 1),
                "min_zone_met": round(min((sup[z] / dem[z]) if dem[z] > 1e-6 else 1.0 for z in dem), 3),
            })
    df = pd.DataFrame(rows)
    summ = {}
    for pol, g in df.groupby("policy"):
        summ[pol] = {
            "released_mcm": round(g["released_mcm"].sum(), 0),
            "demand_mcm": round(g["demand_mcm"].sum(), 0),
            "supplied_mcm": round(g["supplied_mcm"].sum(), 0),
            "unmet_mcm": round((g["demand_mcm"] - g["supplied_mcm"]).sum(), 0),
            "excess_mcm": round(g["excess_mcm"].sum(), 0),
            "demand_met_pct": round(g["supplied_mcm"].sum() / g["demand_mcm"].sum() * 100, 1),
            "water_productivity_pct": round(g["supplied_mcm"].sum() / max(g["released_mcm"].sum(), 1e-6) * 100, 1),
            "end_storage_mcm": float(g["storage_mcm"].iloc[-1]),
            "end_live_mcm": round(float(g["storage_mcm"].iloc[-1]) - DEAD_STORAGE_MCM, 1),
            "min_storage_mcm": float(g["storage_mcm"].min()),
            "min_live_mcm": round(float(g["storage_mcm"].min()) - DEAD_STORAGE_MCM, 1),
            "days_any_zone_below_70pct": int((g["min_zone_met"] < 0.7).sum()),
        }
    out = {"start": start, "end": end, "start_storage_mcm": s0, "start_storage_source": f"{s0_source} (verified)",
           "kc": "satellite NDVI", "baseline": "synthetic full-design-allocation schedule (canals near design capacity all season)", "canal_capacity_cumecs": {"lbc": 120.6, "rbc": 70.2}, "summary": summ}
    proc = ROOT / "data" / "processed"
    df.to_csv(proc / f"eval_{start}_{end}.csv", index=False)
    (proc / f"eval_{start}_{end}.json").write_text(json.dumps(out, indent=2))
    return out


if __name__ == "__main__":
    a, b = (sys.argv[1:3] if len(sys.argv) > 2 else ("2022-10-15", "2023-06-15"))
    print(json.dumps(run(a, b), indent=2))
