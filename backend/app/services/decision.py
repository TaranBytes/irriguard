"""Builds the daily decision for a chosen date: state, forecast, optimised release.

NASA POWER weather ends 29 Jun 2026; later days come from the Open-Meteo cache
(services/live.py). The app runs in REPLAY mode: the operator picks a date and
sees what Irriguard would have recommended that morning.
"""
from __future__ import annotations

from functools import lru_cache

import numpy as np
import pandas as pd

from ..data_store import command_area_daily, ndvi_kc, reservoir_observed, zones_geojson
from ..models.crops import ZONE_CANAL, ZONE_CROPS, zone_kc
from ..models.demand import ASSUMPTIONS, EFFICIENCY, IRRIGABLE_FRACTION, RAIN_FACTOR, TAW_MM, all_zones
from ..models.baseline import in_season
from . import live
from ..models.optimise import OptInput, solve
from ..models.reservoir import (
    CANAL_CAP_CUMECS, CANAL_SOURCE, CUMECS_TO_MCM_DAY, DEAD_STORAGE_MCM, GROSS_CAPACITY_MCM, LIVE_CAPACITY_MCM, OPS, PARAMS, RECESSION_K,
    evaporation_mcm, level_from_storage, simulate,
)

DEFAULT_DATE = "2023-05-13"
MONSOON_ONSET_DOY = 166  # ~15 June, typical onset over south Gujarat


@lru_cache
def weather() -> pd.DataFrame:
    """NASA POWER ET0 + IMD/IMERG rain to 29 Jun 2026, then the Open-Meteo-based live frame to today."""
    w = command_area_daily()
    w = w[(w["date"] >= "2000-06-01") & w["et0_mm"].notna()].reset_index(drop=True)
    obs = live.observed()
    obs = obs[obs["date"] > w["date"].max()]
    if len(obs):
        ext = obs[["date", "et0_mm", "command_rain_mm", "catchment_rain_mm", "rain_source"]]
        w = pd.concat([w, ext], ignore_index=True)
    return w


def clear_caches() -> None:
    for fn in (weather, demand_history, reservoir_history, climatology):
        fn.cache_clear()


@lru_cache
def zone_areas() -> dict[str, float]:
    return {f["properties"]["zone_id"]: f["properties"]["area_ha"] for f in zones_geojson()["features"]}


@lru_cache
def demand_history(kc_mode: str = "ndvi") -> pd.DataFrame:
    return all_zones(weather(), zone_areas(), ndvi_kc() if kc_mode == "ndvi" else None)


@lru_cache
def reservoir_history() -> pd.DataFrame:
    """Simulated storage. Runs from 2000, then restarts from the last VERIFIED reading so that the
    years after the real series ends (May 2025) are not carried by 25 years of accumulated error."""
    tot = demand_history("calendar").groupby("date")["gross_mcm"].sum()
    full = simulate(weather(), tot)
    obs = reservoir_observed().dropna(subset=["live_storage_mcm"])
    if obs.empty:
        return full
    last = obs.iloc[-1]
    w = weather()
    tail = w[w["date"] > last["date"]].reset_index(drop=True)
    if tail.empty:
        return full
    sim_tail = simulate(tail, tot, start_mcm=float(last["live_storage_mcm"]))
    return pd.concat([full[full["date"] <= last["date"]], sim_tail], ignore_index=True)


@lru_cache
def climatology() -> pd.DataFrame:
    w = weather()
    w = w[w["date"].dt.year.between(2001, 2025)]
    g = w.groupby(w["date"].dt.dayofyear)[["et0_mm", "command_rain_mm"]].mean()
    return g.rolling(15, center=True, min_periods=1).mean()


def date_range() -> tuple[str, str]:
    w = weather()
    return str(w["date"].min().date()), str(w["date"].max().date())


# Forecast ablation switch for the season replay (backend/app/evaluation/season.py):
# None = normal behaviour; "climatology" = day-of-year averages only; "perfect" = the weather that
# actually happened (an upper bound no real forecast can reach).
FORECAST_MODE: str | None = None


def forecast(date: pd.Timestamp, horizon: int) -> pd.DataFrame:
    """ET0: trained ARIMA on anomalies (models/forecast.py) when available, else a
    persistence-climatology blend. Rain: climatology."""
    from ..models import forecast as fmod
    w = weather().set_index("date")
    clim = climatology()
    days = pd.date_range(date + pd.Timedelta(days=1), periods=horizon)
    doy = np.minimum(days.dayofyear.to_numpy(), 365)
    if FORECAST_MODE == "perfect":
        a = w.reindex(days)
        return pd.DataFrame({"date": days, "et0_mm": a["et0_mm"].round(2).to_numpy(), "rain_mm": a["command_rain_mm"].fillna(0).round(2).to_numpy(), "source": "perfect (actual weather)"})
    if FORECAST_MODE == "climatology":
        return pd.DataFrame({"date": days, "et0_mm": clim.loc[doy, "et0_mm"].round(2).to_numpy(), "rain_mm": clim.loc[doy, "command_rain_mm"].round(2).to_numpy(), "source": "climatology"})
    nwp = live.forecast_rows(date, horizon)
    if nwp is not None:
        out = pd.DataFrame({"date": nwp["date"].to_numpy(), "et0_mm": nwp["et0_mm"].round(2).to_numpy(), "rain_mm": nwp["command_rain_mm"].round(2).to_numpy()})
        out["source"] = "Open-Meteo forecast"
        return out
    m = fmod.load()
    if m is not None:
        res, c = m
        et0 = fmod.forecast(res, c, w["et0_mm"].dropna(), date, horizon)
    else:
        last7 = w.loc[:date].tail(7)["et0_mm"].mean()
        alpha = np.exp(-np.arange(1, horizon + 1) / 4)  # trust persistence early, climatology later
        et0 = alpha * last7 + (1 - alpha) * clim.loc[doy, "et0_mm"].to_numpy()
    rain = clim.loc[doy, "command_rain_mm"].to_numpy()
    return pd.DataFrame({"date": days, "et0_mm": et0.round(2), "rain_mm": rain.round(2), "source": "ARIMA + climatology"})


def zone_forecast_demand(date: pd.Timestamp, fc: pd.DataFrame, kc_mode: str = "ndvi") -> dict[str, list[float]]:
    dh = demand_history(kc_mode)
    out = {}
    for z in ZONE_CROPS:
        today = dh[(dh["zone_id"] == z) & (dh["date"] == date)].iloc[0]
        soil = float(today["soil_mm"])
        if kc_mode == "ndvi" and today["kc_source"] == "ndvi":
            # canopy changes slowly: hold today's satellite Kc, nudged by the calendar's trend
            cal = zone_kc(z, pd.concat([pd.Series([date]), fc["date"]], ignore_index=True))
            kc = float(today["kc"]) + (cal[1:] - cal[0])
        else:
            kc = zone_kc(z, fc["date"])
        etc = kc * fc["et0_mm"].to_numpy()
        vals = []
        for i in range(len(fc)):
            soil = min(TAW_MM, soil + fc["rain_mm"].iloc[i] * RAIN_FACTOR)
            use = min(soil, etc[i])
            soil -= use
            nir = etc[i] - use
            vals.append(nir * zone_areas()[z] * IRRIGABLE_FRACTION * 10 / EFFICIENCY / 1e6)
        out[z] = vals
    return out


def reserve_target(date: pd.Timestamp, storage_floor: float) -> float:
    """Carry-over needed to keep supplying 80 % of normal demand until monsoon onset."""
    doy = date.dayofyear
    days_left = (MONSOON_ONSET_DOY - doy) % 365
    if days_left > 200 or doy > MONSOON_ONSET_DOY and doy < 280:  # monsoon / post-monsoon refill
        return storage_floor
    dh = demand_history("calendar")
    tot = dh.groupby("date")["gross_mcm"].sum()
    tot = tot[tot.index.year.isin(range(2001, 2026))]
    clim_tot = tot.groupby(tot.index.dayofyear).mean()
    days = [(doy + k - 1) % 365 + 1 for k in range(1, days_left + 1)]
    need = 0.8 * float(clim_tot.reindex(days).fillna(0).sum())
    return min(storage_floor + need, 0.9 * GROSS_CAPACITY_MCM)


def approx_prev_release(date: pd.Timestamp, kc_mode: str, caps: dict[str, float], demand_scale: float = 1.0, days: int = 21) -> dict[str, float]:
    """What the canals were most likely running yesterday: a controller that follows each canal's
    need day by day but obeys the same gate-ramp and minimum-flow rules. Gives realistic tapering
    after a rain event instead of an instant stop. Uses only days before `date`."""
    dh = demand_history(kc_mode)
    win = dh[(dh["date"] >= date - pd.Timedelta(days=days)) & (dh["date"] < date)]
    out = {}
    for c, cap in caps.items():
        zs = [z for z in ZONE_CANAL if ZONE_CANAL[z] == c]
        need = (win[win["zone_id"].isin(zs)].groupby("date")["gross_mcm"].sum() * demand_scale / CUMECS_TO_MCM_DAY).sort_index()
        if need.empty:
            out[c] = 0.0
            continue
        ramp = OPS["ramp_fraction_per_day"] * cap
        r = min(cap, float(need.iloc[0]))
        for d, n in need.items():
            lo = OPS["min_flow_fraction"] * cap if in_season(d) else 0.0
            r = min(cap, max(lo, float(n), r - ramp))   # follow need, but gates close gradually
        out[c] = r
    return out


def decide(date_str: str = DEFAULT_DATE, horizon: int = 10, hedge: float = 1.1,
           storage_pct: float | None = None, canal_scale: float = 1.0, demand_scale: float = 1.0,
           inflow_scale: float = 1.0, kc_mode: str = "ndvi", ops: bool = True,
           prev_release: dict[str, float] | None = None) -> dict:
    date = pd.Timestamp(date_str)
    res = reservoir_history().set_index("date")
    if date not in res.index:
        raise ValueError(f"No data for {date_str}")
    state = res.loc[date]
    # Verified readings: India-WRIS daily (2009–Dec 2023), CWC weekly bulletins (to May 2025).
    # A reading within 2 days is used as is; up to 10 days old it is "anchored": the reading plus the
    # modelled change since then.
    obs_df = reservoir_observed().dropna(subset=["live_storage_mcm"]).set_index("date")
    near = obs_df.loc[date - pd.Timedelta(days=10): date]
    obs_date = str(near.index[-1].date()) if len(near) else None
    obs_source = str(near.iloc[-1]["source"]) if len(near) else None
    if storage_pct is not None:
        storage, storage_prov = float(DEAD_STORAGE_MCM + storage_pct / 100 * LIVE_CAPACITY_MCM), "scenario"  # live %
    elif obs_date:
        reading = float(near.iloc[-1]["live_storage_mcm"])
        gap_days = (date - near.index[-1]).days
        if gap_days <= 2:
            storage, storage_prov = reading, "verified"
        else:
            drift = float(res.loc[date, "storage_mcm"] - res.loc[near.index[-1], "storage_mcm"]) if near.index[-1] in res.index else 0.0
            storage, storage_prov = max(DEAD_STORAGE_MCM, min(GROSS_CAPACITY_MCM, reading + drift)), "anchored"
    else:
        storage, storage_prov = float(state["storage_mcm"]), "simulated"
    prev = obs_df["live_storage_mcm"].loc[date - pd.Timedelta(days=12): date - pd.Timedelta(days=5)]
    if storage_prov in ("verified", "anchored") and len(prev):
        change7 = (storage - float(prev.iloc[-1])) / LIVE_CAPACITY_MCM * 100
    else:
        change7 = float(state["storage_pct"] - res.loc[:date].iloc[-8]["storage_pct"])
    fc = forecast(date, horizon)
    inflow0 = float(state["inflow_mcm"])
    inflow = [inflow0 * RECESSION_K ** (t + 1) * inflow_scale for t in range(horizon)]
    evap = [evaporation_mcm(storage, e) for e in fc["et0_mm"]]
    dem = {z: [v * demand_scale for v in vals] for z, vals in zone_forecast_demand(date, fc, kc_mode).items()}
    # Day 1 of the plan is today. Its need is estimated from the latest complete
    # day (yesterday's modelled demand), so the replay never peeks at today's weather.
    dh_all = demand_history(kc_mode)
    yest = dh_all[dh_all["date"] == date - pd.Timedelta(days=1)].set_index("zone_id")["gross_mcm"]
    for z in dem:
        if z in yest.index:
            dem[z][0] = float(yest[z]) * demand_scale
    floor = DEAD_STORAGE_MCM  # water below the dead level cannot be released
    target = reserve_target(date, floor)
    caps = {c: v * canal_scale for c, v in CANAL_CAP_CUMECS.items()}
    # Operating rules: a minimum flow in season and gradual gate changes. Yesterday's release is
    # taken from the caller (season replay) or approximated by yesterday's need on each canal.
    season = [in_season(date + pd.Timedelta(days=t)) for t in range(horizon)]
    if prev_release is None:
        prev_release = approx_prev_release(date, kc_mode, caps, demand_scale)
    result = solve(OptInput(
        storage, inflow, evap, dem, floor, target, caps, None, hedge,
        season=season if ops else None,
        prev_release_cumecs=prev_release if ops else None,
        min_flow_fraction=OPS["min_flow_fraction"] if ops else 0.0,
        ramp_fraction=OPS["ramp_fraction_per_day"] if ops else None,
    ))

    # today's zone picture (model, from actual weather up to the date)
    dh = demand_history(kc_mode)
    today = dh[dh["date"] == date].set_index("zone_id")
    zones = []
    day0 = result.get("plan", [{}])[0]
    for z in ZONE_CROPS:
        d0 = day0.get("zones", {}).get(z, {})
        dmd = d0.get("demand_mcm", 0.0)
        alloc = d0.get("allocated_mcm", 0.0)
        met = alloc / dmd if dmd > 1e-6 else 1.0
        zones.append({
            "zone_id": z, "canal": ZONE_CANAL[z], "area_ha": zone_areas()[z],
            "kc": float(today.at[z, "kc"]), "kc_source": str(today.at[z, "kc_source"]), "etc_mm": float(today.at[z, "etc_mm"]),
            "nir_mm": float(today.at[z, "nir_mm"]), "soil_mm": float(today.at[z, "soil_mm"]),
            "demand_mcm": round(dmd, 3), "allocated_mcm": round(alloc, 3), "met": round(met, 3),
            "stress": "low" if met >= 0.9 else "moderate" if met >= 0.7 else "high",
            "crops": ZONE_CROPS[z],
        })
    rel = day0.get("release_cumecs", {})
    total_dem = sum(z["demand_mcm"] for z in zones)
    total_alloc = sum(z["allocated_mcm"] for z in zones)
    return {
        "date": date_str,
        "horizon_days": horizon,
        "status": result["status"],
        "recommendation": {
            "release_cumecs": round(sum(rel.values()), 1),
            "by_canal_cumecs": rel,
            "demand_mcm": round(total_dem, 3),
            "allocated_mcm": round(total_alloc, 3),
            "demand_met": round(total_alloc / total_dem, 3) if total_dem > 1e-6 else 1.0,
            "binding": result.get("binding", []),
            "max_fraction_short": result.get("max_fraction_short"),
        },
        "reservoir": {
            "storage_mcm": round(storage, 1),
            "storage_pct": round((storage - DEAD_STORAGE_MCM) / LIVE_CAPACITY_MCM * 100, 2),  # live %
            "live_mcm": round(storage - DEAD_STORAGE_MCM, 1),
            "dead_storage_mcm": DEAD_STORAGE_MCM,
            "live_capacity_mcm": LIVE_CAPACITY_MCM,
            "level_m": round(float(level_from_storage(storage)), 2),
            "inflow_cumecs": round(inflow0 / CUMECS_TO_MCM_DAY, 1),
            "storage_change_7d_pct": round(change7, 2),
            "observed_on": obs_date,
            "observed_source": obs_source,
            "floor_mcm": floor,
            "reserve_target_mcm": round(target, 1),
            "provenance": storage_prov,
        },
        "forecast": fc.assign(date=fc["date"].dt.strftime("%Y-%m-%d")).to_dict(orient="records"),
        "forecast_source": str(fc["source"].iloc[0]),
        "is_today": bool(live.today() is not None and date == live.today()),
        "plan": result.get("plan", []),
        "zones": zones,
        "operations": {
            "enabled": ops, **OPS,
            "min_flow_cumecs": {c: round(OPS["min_flow_fraction"] * caps[c], 1) for c in caps},
            "ramp_cumecs_per_day": {c: round(OPS["ramp_fraction_per_day"] * caps[c], 1) for c in caps},
            "prev_release_cumecs": {c: round(v, 1) for c, v in prev_release.items()},
            "in_season": season[0],
            "status": "assumed operating rules, not department rules",
        },
        "assumptions": {**ASSUMPTIONS, "reservoir": PARAMS, "hedge_weight": hedge,
                        "forecast": "ET0: ARIMA(2,0,1) on anomalies, trained 2001-2019, backtested 2021-2025; rain: climatology; inflow: recession",
                        "storage_floor": "dead storage 684 MCM (below MDDL 82.30 m)",
                        "canal_capacity_cumecs": CANAL_CAP_CUMECS, "canal_capacity_source": CANAL_SOURCE},
        "kc_mode": kc_mode,
        "provenance": {"weather": "verified", "demand": "model", "kc": "verified" if kc_mode == "ndvi" else "literature",
                       "reservoir": storage_prov, "inflow": "model", "recommendation": "model"},
    }
