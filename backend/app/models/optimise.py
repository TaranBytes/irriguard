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

Only day 1 is recommended; the plan is re-solved every day (receding horizon).
"""
from __future__ import annotations

from dataclasses import dataclass

import pulp

from .crops import ZONE_CANAL
from .reservoir import CANAL_CAP_CUMECS, CUMECS_TO_MCM_DAY, MIN_RELEASE_MCM, OTHER_RELEASE_MCM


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
    S = {t: pulp.LpVariable(f"S_{t}", lowBound=inp.storage_floor_mcm) for t in range(H + 1)}
    frac = pulp.LpVariable("max_frac_short", lowBound=0, upBound=1)
    gap = pulp.LpVariable("reserve_gap", lowBound=0)

    total_d = sum(sum(v) for v in inp.demand_mcm.values()) or 1.0
    m += (
        pulp.lpSum(w[z] * sh[z, t] for z in zones for t in T) / total_d * 100
        + 20 * frac
        + inp.hedge_weight * gap / total_d * 100
        + 1e-3 * pulp.lpSum(r.values())
    )
    m += S[0] == inp.storage_mcm
    for t in T:
        for z in zones:
            d = inp.demand_mcm[z][t]
            m += x[z, t] + sh[z, t] == d
            m += sh[z, t] <= frac * d
        for c in caps:
            m += pulp.lpSum(x[z, t] for z in zones if ZONE_CANAL[z] == c) == r[c, t]
        m += S[t + 1] == S[t] + inp.inflow_mcm[t] - pulp.lpSum(r[c, t] for c in caps) - inp.evap_mcm[t] - MIN_RELEASE_MCM - OTHER_RELEASE_MCM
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
            "zones": {z: {"demand_mcm": round(inp.demand_mcm[z][t], 3), "allocated_mcm": round(v(x[z, t]), 3)} for z in zones},
        })
    day0 = plan[0]
    binding = []
    for c in caps:
        if day0["release_mcm"][c] >= caps[c] - 1e-3:
            binding.append(f"{c.upper()} at capacity ({(inp.canal_cap_cumecs or CANAL_CAP_CUMECS)[c]:.0f} m³/s)")
    if v(gap) > 1e-3:
        binding.append(f"carry-over target missed by {v(gap):.0f} MCM")
    if any(abs(v(S[t]) - inp.storage_floor_mcm) < 1e-3 for t in range(1, H + 1)):
        binding.append("storage floor reached")
    return {
        "status": "Optimal",
        "objective": round(v(m.objective), 4),
        "max_fraction_short": round(v(frac), 3),
        "reserve_gap_mcm": round(v(gap), 1),
        "binding": binding,
        "plan": plan,
    }
