"""Extra season replays for the Release page.

- Main replays (written as eval_<start>_<end>.json/csv): 2022-23 and 2024-25 (existing), plus a
  dry year (2018-19: lowest verified 15 Oct storage since 2009, weakest catchment monsoon) and a
  wet year (2019-20: reservoir full, wettest catchment monsoon in the verified record).
- Forecast ablation: the same replay with climatology, the normal forecast (ARIMA ET0 +
  climatology rain) and a perfect forecast (actual weather; an upper bound).
- Efficiency sensitivity: canal-to-field efficiency 0.35 / 0.45 / 0.60.

Usage: backend/.venv/bin/python -m backend.app.evaluation.experiments
Writes data/processed/eval_experiments.json
"""
from __future__ import annotations

import datetime as dt
import json
from pathlib import Path

from . import season

ROOT = Path(__file__).resolve().parents[3]
# other_release: hydropower + other non-irrigation outflow, MCM/day. The calibrated average is 10;
# in 2018-19 the real total outflow + evaporation was only ~12 MCM/day (verified storage fell
# 2,548 MCM with ~451 MCM modelled inflow), which leaves no room for irrigation at 10/day, so the
# dry-year replay assumes drought operation with other releases cut to 3 MCM/day (assumption).
SEASONS = {
    "2022": ("2022-10-15", "2023-06-15", "2022–23", "Reservoir full in October; the main demo season", None),
    "2024": ("2024-10-15", "2025-06-15", "2024–25", "Most recent season with verified storage (CWC bulletins)", None),
    "2018": ("2018-10-15", "2019-06-15", "2018–19 dry", "Dry year: lowest verified October storage since 2009 (41 % usable) after the weakest catchment monsoon. Hydropower and other releases assumed cut to 3 MCM/day (drought operation).", 3.0),
    "2019": ("2019-10-15", "2020-06-15", "2019–20 wet", "Wet year: reservoir full after the wettest catchment monsoon in the verified record", None),
}
ABLATION = [("climatology", "Climatology only"), (None, "Irriguard's forecast"), ("perfect", "Perfect forecast (upper bound)")]
EFFS = [0.35, 0.45, 0.60]


def slim(s: dict) -> dict:
    keys = ["released_mcm", "demand_mcm", "demand_met_pct", "water_productivity_pct", "end_live_mcm", "excess_mcm", "days_any_zone_below_70pct",
            "hit_dead_storage", "first_day_at_dead_storage", "days_at_dead_storage"]
    return {k: (float(s[k]) if isinstance(s[k], float) else s[k]) for k in keys}


def main() -> dict:
    out = {"generated_utc": dt.datetime.utcnow().isoformat(timespec="seconds"), "seasons": {}, "ablation": {}, "efficiency": {}}
    for key, (a, b, label, why, other) in SEASONS.items():
        r = season.run(a, b, other_release_mcm=other)
        out["seasons"][key] = {"start": a, "end": b, "label": label, "why": why, "other_release_mcm_per_day": r["other_release_mcm_per_day"],
                               "summary": {p: slim(v) for p, v in r["summary"].items()}}
        print(label, json.dumps(out["seasons"][key]["summary"]))
    for key in ("2022", "2018"):
        a, b, label, _, other = SEASONS[key]
        out["ablation"][key] = []
        for mode, name in ABLATION:
            r = season.run(a, b, forecast_mode=mode, other_release_mcm=other, write=False)
            out["ablation"][key].append({"mode": mode or "model", "name": name, "irriguard": slim(r["summary"]["irriguard"])})
            print(label, name, out["ablation"][key][-1]["irriguard"])
        out["efficiency"][key] = []
        for e in EFFS:
            r = season.run(a, b, efficiency=e, other_release_mcm=other, write=False)
            I, F = r["summary"]["irriguard"], r["summary"]["fixed"]
            out["efficiency"][key].append({"efficiency": e, "irriguard": slim(I), "fixed": slim(F),
                                           "saving_pct": round((1 - I["released_mcm"] / F["released_mcm"]) * 100, 1)})
            print(label, e, out["efficiency"][key][-1]["saving_pct"], I["demand_met_pct"], F["demand_met_pct"])
    (ROOT / "data" / "processed" / "eval_experiments.json").write_text(json.dumps(out, indent=2))
    return out


def planned() -> dict:
    """Fairer baseline: the planner sets ONE constant flow at the start of the season, sized so the
    season's volume equals the average Oct 15 - Jun 15 crop demand of 2009-2021 (known beforehand).
    Same idea as supply-based rotational schedules (e.g. warabandi): water by roster, not by daily need."""
    import pandas as pd
    from ..models.baseline import fixed_schedule
    from ..models.reservoir import CUMECS_TO_MCM_DAY
    from ..services import decision as svc
    tot = svc.demand_history("ndvi").groupby("date")["gross_mcm"].sum()
    vols = [float(tot[f"{y}-10-15":f"{y + 1}-06-15"].sum()) for y in range(2009, 2022)]
    plan = sum(vols) / len(vols)
    p = ROOT / "data" / "processed" / "eval_experiments.json"
    out = json.loads(p.read_text())
    out["planned"] = {"planned_volume_mcm": round(plan), "years": "2009-2021", "seasons": {}}
    for key, (a, b, label, _, other) in SEASONS.items():
        full = sum(sum(fixed_schedule(d).values()) * CUMECS_TO_MCM_DAY for d in pd.date_range(a, b))
        k = plan / full
        r = season.run(a, b, other_release_mcm=other, fixed_scale=k, tag="_planned")
        out["planned"]["seasons"][key] = {"fixed_scale": round(k, 3), "summary": {q: slim(v) for q, v in r["summary"].items()}}
        print(label, k, json.dumps(out["planned"]["seasons"][key]["summary"]))
    p.write_text(json.dumps(out, indent=2))
    return out


ROTATION = (13, 8)  # 21-day cycle (Maharashtra rabi rotation length, Gorantiwar & Thokal 2012);
# 13 days at design capacity gives about the same season volume as the planned schedule


def rotation() -> dict:
    """Rotational supply: both canals at design capacity for 13 days, closed for 8 (21-day cycle)."""
    p = ROOT / "data" / "processed" / "eval_experiments.json"
    out = json.loads(p.read_text())
    out["rotation"] = {"on_days": ROTATION[0], "off_days": ROTATION[1], "seasons": {}}
    for key, (a, b, label, _, other) in SEASONS.items():
        r = season.run(a, b, other_release_mcm=other, rotation=ROTATION, tag="_rotation")
        out["rotation"]["seasons"][key] = {"summary": {q: slim(v) for q, v in r["summary"].items()}}
        print(label, json.dumps(out["rotation"]["seasons"][key]["summary"]))
    p.write_text(json.dumps(out, indent=2))
    return out


if __name__ == "__main__":
    import sys
    if "planned" in sys.argv:
        planned()
    elif "rotation" in sys.argv:
        rotation()
    else:
        main(); planned(); rotation()
