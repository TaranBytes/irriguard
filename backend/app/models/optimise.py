"""Release optimiser: a linear programme solved with PuLP (CBC).

Decision: how much to release into each canal on each day of a short horizon
(default 10 days), and how to share it between zones.

  minimise   Σ_t Σ_z w_z·short_z,t / D_z,t-normalised      (unmet demand)
           + μ·max_fraction_short                           (equity: no zone left far behind)
           + λ·reserve_gap                                  (hedging: λ = hedge_weight × shortage cost)
           + ε·Σ release                                    (no water released without need)
  subject to
     x_z,t + short_z,t = D_z,t                     demand balance (gross, at canal head)
     Σ_{z on canal c} x_z,t = r_c,t ≤ cap_c        canal capacity
     S_t+1 = S_t + I_t − Σ_c r_c,t − E_t − R_min − R_other   mass balance
     S_t ≥ S_floor                                 storage floor = dead storage (684 MCM, MDDL 82.30 m)
     S_H + reserve_gap ≥ S_reserve                 soft carry-over target
     short_z,t ≤ max_fraction_short·D_z,t

Operating rules (assumed, not department rules; see models/reservoir.py OPS):
     r_c,t ≥ min_flow_c in irrigation season        canals are kept charged (soft)
     |r_c,t − r_c,t−1| ≤ ramp_c                     gates change gradually (up hard, down soft);
                                                    r_c,-1 is yesterday's release
     Σ_z x_z,t + waste_c,t = r_c,t                  water kept flowing beyond need is "waste"
                                                    (to drains and tail ponds)

Only day 1 is recommended; the plan is re-solved every day (receding horizon).
"""
from __future__ import annotations

from dataclasses import dataclass

import pulp

from .crops import ZONE_CANAL
from . import reservoir as _res
from .reservoir import CANAL_CAP_CUMECS, CUMECS_TO_MCM_DAY, MIN_RELEASE_MCM


@dataclass
class OptInput:
    storage_mcm: float
    inflow_mcm: list[float]            # per day of horizon
    evap_mcm: list[float]
    demand_mcm: dict[str, list[float]]  # zone -> per day (gross, at head)
    storage_floor_mcm: float = 0.0
    reserve_target_mcm: float = 0.0
    canal_cap_cumecs: dict[str, float] | None = None
    priority: dict[str, float] | None = None
    hedge_weight: float = 0.5  # value of 1 MCM of carry-over relative to 1 MCM of demand today
    season: list[bool] | None = None          # per horizon day: is the irrigation season open?
    prev_release_cumecs: dict[str, float] | None = None  # yesterday's release per canal
    min_flow_fraction: float = 0.0            # of canal capacity, kept in season
    ramp_fraction: float | None = None        # max change per day, of canal capacity


def solve(inp: OptInput) -> dict:
    zones = list(inp.demand_mcm)
    H = len(inp.inflow_mcm)
    caps = {c: v * CUMECS_TO_MCM_DAY for c, v in (inp.canal_cap_cumecs or CANAL_CAP_CUMECS).items()}
    w = inp.priority or {z: 1.0 for z in zones}
    m = pulp.LpProblem("ukai_release", pulp.LpMinimize)
    T = range(H)
    x = {(z, t): pulp.LpVariable(f"x_{z}_{t}", lowBound=0) for z in zones for t in T}
    sh = {(z, t): pulp.LpVariable(f"short_{z}_{t}", lowBound=0) for z in zones for t in T}
    r = {(c, t): pulp.LpVariable(f"r_{c}_{t}", lowBound=0, upBound=caps[c]) for c in caps for t in T}
    S = {t: pulp.LpVariable(f"S_{t}") for t in range(H + 1)}
    # dead storage is a hard floor for releases, but evaporation and committed outflows can still
    # pull storage below it in a drought, so the floor is enforced with a very expensive slack
    # (otherwise the LP is infeasible and gives no advice exactly when it matters most)
    below = {t: pulp.LpVariable(f"below_floor_{t}", lowBound=0) for t in range(1, H + 1)}
    frac = pulp.LpVariable("max_frac_short", lowBound=0, upBound=1)
    gap = pulp.LpVariable("reserve_gap", lowBound=0)
    waste = {(c, t): pulp.LpVariable(f"waste_{c}_{t}", lowBound=0) for c in caps for t in T}
    min_slack = {(c, t): pulp.LpVariable(f"minslack_{c}_{t}", lowBound=0) for c in caps for t in T}
    down_slack = {(c, t): pulp.LpVariable(f"downslack_{c}_{t}", lowBound=0) for c in caps for t in T}
    ops_on = inp.ramp_fraction is not None and inp.prev_release_cumecs is not None
    min_c = {c: (inp.min_flow_fraction * caps[c]) for c in caps}
    ramp_c = {c: ((inp.ramp_fraction or 0.0) * caps[c]) for c in caps}

    total_d = sum(sum(v) for v in inp.demand_mcm.values()) or 1.0
    m += (
        pulp.lpSum(w[z] * sh[z, t] for z in zones for t in T) / total_d * 100
        + 20 * frac
        + inp.hedge_weight * gap / total_d * 100
        + 1e-3 * pulp.lpSum(r.values())
        + 2e-2 * pulp.lpSum(waste.values())
        + 5.0 * pulp.lpSum(min_slack.values())
        + 5.0 * pulp.lpSum(down_slack.values())
        + 1e4 * pulp.lpSum(below.values())
    )
    m += S[0] == inp.storage_mcm
    for t in T:
        for z in zones:
            d = inp.demand_mcm[z][t]
            m += x[z, t] + sh[z, t] == d
            m += sh[z, t] <= frac * d
        for c in caps:
            m += pulp.lpSum(x[z, t] for z in zones if ZONE_CANAL[z] == c) + waste[c, t] == r[c, t]
            if inp.season is not None and inp.season[t] and min_c[c] > 0:
                m += r[c, t] + min_slack[c, t] >= min_c[c]
            if ops_on:
                prev = (inp.prev_release_cumecs[c] * CUMECS_TO_MCM_DAY) if t == 0 else r[c, t - 1]
                m += r[c, t] <= prev + ramp_c[c]
                m += r[c, t] + down_slack[c, t] >= prev - ramp_c[c]
        m += S[t + 1] == S[t] + inp.inflow_mcm[t] - pulp.lpSum(r[c, t] for c in caps) - inp.evap_mcm[t] - MIN_RELEASE_MCM - _res.OTHER_RELEASE_MCM
    for t in range(1, H + 1):
        m += S[t] + below[t] >= inp.storage_floor_mcm
    m += S[H] + gap >= inp.reserve_target_mcm

    status = m.solve(pulp.PULP_CBC_CMD(msg=False))
    if pulp.LpStatus[status] != "Optimal":
        return {"status": pulp.LpStatus[status]}

    v = lambda e: float(pulp.value(e) or 0.0)
    plan = []
    for t in T:
        plan.append({
            "day": t,
            "release_mcm": {c: round(v(r[c, t]), 3) for c in caps},
            "release_cumecs": {c: round(v(r[c, t]) / CUMECS_TO_MCM_DAY, 1) for c in caps},
            "storage_end_mcm": round(v(S[t + 1]), 1),
            "waste_mcm": round(sum(v(waste[c, t]) for c in caps), 3),
            "zones": {z: {"demand_mcm": round(inp.demand_mcm[z][t], 3), "allocated_mcm": round(v(x[z, t]), 3)} for z in zones},
        })
    day0 = plan[0]
    binding = []
    for c in caps:
        if day0["release_mcm"][c] >= caps[c] - 1e-3:
            binding.append(f"{c.upper()} at capacity ({(inp.canal_cap_cumecs or CANAL_CAP_CUMECS)[c]:.0f} m³/s)")
    if ops_on:
        for c in caps:
            r0 = v(r[c, 0])
            prev0 = inp.prev_release_cumecs[c] * CUMECS_TO_MCM_DAY
            if r0 >= prev0 + ramp_c[c] - 1e-3 and r0 < caps[c] - 1e-3:
                binding.append(f"{c.upper()} ramping up: gates open at most {ramp_c[c] / CUMECS_TO_MCM_DAY:.0f} m³/s a day")
            elif r0 <= prev0 - ramp_c[c] + 1e-3 and prev0 > 0:
                binding.append(f"{c.upper()} tapering: gates close at most {ramp_c[c] / CUMECS_TO_MCM_DAY:.0f} m³/s a day")
            elif inp.season and inp.season[0] and min_c[c] > 0 and r0 <= min_c[c] + 1e-3 and day0["zones"] and sum(
                    day0["zones"][z]["demand_mcm"] for z in zones if ZONE_CANAL[z] == c) < min_c[c]:
                binding.append(f"{c.upper()} kept charged at {min_c[c] / CUMECS_TO_MCM_DAY:.0f} m³/s minimum flow")
    if v(gap) > 1e-3:
        binding.append(f"carry-over target missed by {v(gap):.0f} MCM")
    if any(v(S[t]) - inp.storage_floor_mcm < 1e-3 for t in range(1, H + 1)):
        binding.append("storage floor reached")
    return {
        "status": "Optimal",
        "objective": round(v(m.objective), 4),
        "max_fraction_short": round(v(frac), 3),
        "reserve_gap_mcm": round(v(gap), 1),
        "binding": binding,
        "plan": plan,
    }
