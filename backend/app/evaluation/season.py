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
from ..models.baseline import fixed_schedule, in_season
from ..models import reservoir as res_mod
from ..models.crops import ZONE_CANAL
from ..models.demand import EFFICIENCY, IRRIGABLE_FRACTION
from ..models.reservoir import (
    CANAL_CAP_CUMECS, CUMECS_TO_MCM_DAY, DEAD_STORAGE_MCM, GROSS_CAPACITY_MCM, LIVE_CAPACITY_MCM, MIN_RELEASE_MCM, evaporation_mcm, inflow_series,
)
from ..services import decision as svc

ROOT = Path(__file__).resolve().parents[3]


# Irrigation water a field can hold for later days, in mm over the irrigated area: FAO-56
# readily available water (p = 0.5 of the 120 mm total available water). Lets an on/off rotation
# be judged fairly: water given on an "on" day is used by the crop on the following "off" days.
SOIL_BUFFER_MM = 60.0


def buffer_caps(scale: float) -> dict[str, float]:
    """Per-zone field storage in gross (canal-head) MCM."""
    return {z: SOIL_BUFFER_MM * a * IRRIGABLE_FRACTION * 10 / EFFICIENCY / 1e6 * scale for z, a in svc.zone_areas().items()}


def deliver(release: dict[str, float], demand: dict[str, float], buf: dict[str, float] | None = None,
            cap: dict[str, float] | None = None) -> tuple[dict[str, float], float]:
    """Share each canal's water among its zones by demand. Water used by crops today comes from the
    canal first, then from field storage (buf); canal water beyond today's demand refills field
    storage up to cap, and the rest is excess. buf is updated in place. Returns used per zone, excess."""
    supplied, excess = {}, 0.0
    for c in ("lbc", "rbc"):
        zs = [z for z in demand if ZONE_CANAL[z] == c]
        d = sum(demand[z] for z in zs)
        vol = release.get(c, 0.0) * CUMECS_TO_MCM_DAY
        for z in zs:
            supplied[z] = min(demand[z], vol * (demand[z] / d)) if d > 0 else 0.0
        left = max(0.0, vol - sum(supplied[z] for z in zs))
        if buf is not None:
            for z in zs:  # short zones draw on what the field already holds
                take = min(buf[z], demand[z] - supplied[z])
                supplied[z] += take
                buf[z] -= take
            room = {z: cap[z] - buf[z] for z in zs}
            tot_room = sum(room.values())
            put = min(left, tot_room)
            for z in zs:
                if tot_room > 0:
                    buf[z] += put * room[z] / tot_room
            left -= put
        excess += left
    return supplied, excess


def run(start: str, end: str, hedge: float = 1.1, forecast_mode: str | None = None,
        efficiency: float = EFFICIENCY, other_release_mcm: float | None = None, write: bool = True,
        area_scale: float = 1.0, fixed_scale: float = 1.0, tag: str = "",
        rotation: tuple[int, int] | None = None, soil_buffer: bool = True) -> dict:
    """forecast_mode: None (normal), "climatology" or "perfect" (ablation).
    efficiency: canal-to-field efficiency; changes the gross demand both policies face.
    fixed_scale: baseline flow as a fraction of the full-allocation schedule.
    rotation: (on_days, off_days): baseline runs both canals at design capacity for on_days, then
    closes them for off_days (rotational supply), instead of a constant flow.
    soil_buffer: both policies' fields hold surplus water for later days (see SOIL_BUFFER_MM)."""
    svc.FORECAST_MODE = forecast_mode
    default_other = res_mod.OTHER_RELEASE_MCM
    other = default_other if other_release_mcm is None else other_release_mcm
    res_mod.OTHER_RELEASE_MCM = other  # the optimiser plans with the same committed outflow
    scale = EFFICIENCY / efficiency * area_scale  # area_scale: irrigated area relative to the model's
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
    caps = buffer_caps(scale) if soil_buffer else None
    bufs = {p: ({z: 0.0 for z in caps} if soil_buffer else None) for p in ("irriguard", "fixed")}
    rows = []
    for d in days:
        dem = {z: v * scale for z, v in dh[dh["date"] == d].set_index("zone_id")["gross_mcm"].to_dict().items()}
        et0 = float(w.at[d, "et0_mm"])
        for pol in ("irriguard", "fixed"):
            s = state[pol]
            if pol == "irriguard":
                out_d = svc.decide(str(d.date()), hedge=hedge, storage_pct=(s - DEAD_STORAGE_MCM) / LIVE_CAPACITY_MCM * 100, prev_release=prev_rel, demand_scale=scale)
                rec = out_d["recommendation"]["by_canal_cumecs"]
                if not rec:
                    raise RuntimeError(f"{d.date()}: optimiser status {out_d['status']}, storage {s:.0f} MCM")
            else:
                if rotation:
                    on, off = rotation
                    run_today = in_season(d) and (d - days[0]).days % (on + off) < on
                    rec = {c: (CANAL_CAP_CUMECS[c] if run_today else 0.0) for c in CANAL_CAP_CUMECS}
                else:
                    rec = {c: v * fixed_scale for c, v in fixed_schedule(d).items()}
            evap = evaporation_mcm(s, et0)
            committed = min(MIN_RELEASE_MCM + other, max(0.0, s + q[d] - evap - floor))  # no outflow below dead level
            avail = max(0.0, s + q[d] - evap - committed - floor)
            want = (rec["lbc"] + rec["rbc"]) * CUMECS_TO_MCM_DAY
            if want > avail and want > 0:  # physically cannot release below the floor
                k = avail / want
                rec = {c: v * k for c, v in rec.items()}
            if pol == "irriguard":
                prev_rel = dict(rec)
            sup, excess = deliver(rec, dem, bufs[pol], caps)
            released = (rec["lbc"] + rec["rbc"]) * CUMECS_TO_MCM_DAY
            s_new = min(GROSS_CAPACITY_MCM, s + q[d] - evap - committed - released)
            state[pol] = max(0.0, s_new)
            rows.append({
                "date": d.date().isoformat(), "policy": pol, "release_cumecs": round(released / CUMECS_TO_MCM_DAY, 1),
                "released_mcm": round(released, 3), "demand_mcm": round(sum(dem.values()), 3),
                "supplied_mcm": round(sum(sup.values()), 3), "excess_mcm": round(excess, 3),
                "storage_mcm": round(state[pol], 1),
                "min_zone_met": round(min((sup[z] / dem[z]) if dem[z] > 1e-6 else 1.0 for z in dem), 3),
                "zones_below_70": int(sum(1 for z in dem if dem[z] > 1e-6 and sup[z] / dem[z] < 0.7)),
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
            "end_live_mcm": round(max(0.0, float(g["storage_mcm"].iloc[-1]) - DEAD_STORAGE_MCM), 1),
            "min_storage_mcm": float(g["storage_mcm"].min()),
            "min_live_mcm": round(max(0.0, float(g["storage_mcm"].min()) - DEAD_STORAGE_MCM), 1),
            "days_any_zone_below_70pct": int((g["min_zone_met"] < 0.7).sum()),
            "zone_days_below_70pct": int(g["zones_below_70"].sum()),
            "worst_day_zone_met_pct": round(float(g["min_zone_met"].min()) * 100, 1),
            "hit_dead_storage": bool(g["storage_mcm"].min() <= DEAD_STORAGE_MCM + 1),
            "first_day_at_dead_storage": (str(g.loc[g["storage_mcm"] <= DEAD_STORAGE_MCM + 1, "date"].iloc[0]) if (g["storage_mcm"] <= DEAD_STORAGE_MCM + 1).any() else None),
            "days_at_dead_storage": int((g["storage_mcm"] <= DEAD_STORAGE_MCM + 1).sum()),
        }
    out = {"start": start, "end": end, "start_storage_mcm": s0, "start_storage_source": f"{s0_source} (verified)",
           "kc": "satellite NDVI", "baseline": "synthetic full-design-allocation schedule (canals near design capacity all season)", "canal_capacity_cumecs": {"lbc": 120.6, "rbc": 70.2},
           "forecast_mode": forecast_mode or "model", "efficiency": efficiency, "summary": summ}
    svc.FORECAST_MODE = None
    res_mod.OTHER_RELEASE_MCM = default_other
    out["other_release_mcm_per_day"] = other
    if not write:
        return out
    proc = ROOT / "data" / "processed"
    out["soil_buffer_mm"] = SOIL_BUFFER_MM if soil_buffer else 0.0
    if rotation:
        out["baseline"] = f"synthetic rotational schedule: both canals at design capacity {rotation[0]} days on, {rotation[1]} days off"
        out["rotation_days"] = list(rotation)
    elif fixed_scale != 1.0:
        out["baseline"] = f"synthetic planned seasonal schedule: constant flow sized to an average year's demand ({fixed_scale:.0%} of design capacity)"
        out["fixed_scale"] = fixed_scale
    df.to_csv(proc / f"eval_{start}_{end}{tag}.csv", index=False)
    (proc / f"eval_{start}_{end}{tag}.json").write_text(json.dumps(out, indent=2))
    return out


if __name__ == "__main__":
    a, b = (sys.argv[1:3] if len(sys.argv) > 2 else ("2022-10-15", "2023-06-15"))
    print(json.dumps(run(a, b), indent=2))
