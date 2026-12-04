from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, HTTPException, Query

from ..envelope import envelope
from ..services import decision as svc

router = APIRouter(prefix="/api", tags=["decision"])


def _rec(df):
    out = df.copy()
    out["date"] = out["date"].dt.strftime("%Y-%m-%d")
    return out.astype(object).where(out.notna(), None).to_dict(orient="records")


@router.get("/meta/dates")
def dates():
    lo, hi = svc.date_range()
    t = svc.live.today()
    return envelope({"min": lo, "max": hi, "default": svc.DEFAULT_DATE, "today": str(t.date()) if t is not None else None, "mode": "replay"}, "verified", "weather data coverage")


@router.get("/live/status")
def live_status():
    return envelope(svc.live.status(), "model", "Open-Meteo archive + forecast, calibrated to our own series")


@router.post("/live/refresh")
def live_refresh():
    """Re-download recent weather and the forecast (needs internet; keeps the cache on failure)."""
    return envelope(svc.live.refresh(), "model", "Open-Meteo")


@router.get("/decision")
def decision(
    date: str = svc.DEFAULT_DATE,
    horizon: int = Query(10, ge=3, le=30),
    hedge: float = Query(1.1, ge=0, le=5),
    storage_pct: Optional[float] = Query(None, ge=0, le=100),
    canal_scale: float = Query(1.0, ge=0.1, le=2),
    demand_scale: float = Query(1.0, ge=0.1, le=3),
    inflow_scale: float = Query(1.0, ge=0, le=5),
    kc_mode: str = Query("ndvi", pattern="^(ndvi|calendar)$"),
    ops: bool = True,
):
    """Optimised release recommendation for one morning (replay mode). Advisory only."""
    try:
        out = svc.decide(date, horizon, hedge, storage_pct, canal_scale, demand_scale, inflow_scale, kc_mode, ops)
    except ValueError as e:
        raise HTTPException(404, str(e))
    return envelope(out, "model", "Irriguard demand model + PuLP optimiser; reservoir state labelled in data.reservoir.provenance")


@router.get("/demand/series")
def demand_series(start: str = "2025-06-01", end: str = "2026-06-29"):
    d = svc.demand_history()
    d = d[(d["date"] >= start) & (d["date"] <= end)]
    g = d.groupby("date").agg(gross_mcm=("gross_mcm", "sum"), etc_mm=("etc_mm", "mean"), nir_mm=("nir_mm", "mean"), kc=("kc", "mean")).round(3).reset_index()
    return envelope(_rec(g), "model", "FAO-56 Kc × ET0 bucket model")


@router.get("/demand/zones")
def demand_zones(start: str = "2026-01-01", end: str = "2026-06-29"):
    d = svc.demand_history()
    d = d[(d["date"] >= start) & (d["date"] <= end)]
    return envelope(_rec(d), "model", "FAO-56 Kc × ET0 bucket model")


@router.get("/evaluation/experiments")
def evaluation_experiments():
    """Season list (incl. dry/wet years), forecast ablation and efficiency sensitivity
    (precomputed by backend.app.evaluation.experiments)."""
    import json
    from pathlib import Path
    p = Path(__file__).resolve().parents[3] / "data" / "processed" / "eval_experiments.json"
    if not p.exists():
        raise HTTPException(404, "Run: python -m backend.app.evaluation.experiments")
    return envelope(json.loads(p.read_text()), "model", "Season replays; baseline is synthetic, storage start verified")


@router.get("/evaluation")
def evaluation(start: str = "2022-10-15", end: str = "2023-06-15", baseline: str = "full"):
    """Season replay: Irriguard vs the synthetic fixed schedule (precomputed by backend.app.evaluation.season)."""
    import json
    from pathlib import Path
    import pandas as pd
    base = Path(__file__).resolve().parents[3] / "data" / "processed"
    tag = {"planned": "_planned", "rotation": "_rotation"}.get(baseline, "")
    js, cs = base / f"eval_{start}_{end}{tag}.json", base / f"eval_{start}_{end}{tag}.csv"
    if not js.exists():
        raise HTTPException(404, "Run: python -m backend.app.evaluation.season " + start + " " + end)
    daily = pd.read_csv(cs)
    return envelope({**json.loads(js.read_text()), "daily": daily.to_dict(orient="records")}, "model",
                    "Season replay; baseline is synthetic, storage start verified")


@router.get("/releases/inferred")
def releases_inferred(start: str = "2018-01-01", end: str = "2023-12-31"):
    from ..data_store import reservoir_observed
    from ..models.baseline import inferred_outflow
    from ..models.reservoir import inflow_series
    w = svc.weather()
    io = inferred_outflow(reservoir_observed(), inflow_series(w), w.set_index("date")["et0_mm"])
    io = io[(io["date"] >= start) & (io["date"] <= end)]
    return envelope(_rec(io), "model", "Inferred total Ukai outflow = modelled inflow − verified storage change − evaporation")


@router.get("/forecast/backtest")
def forecast_backtest():
    import json
    from pathlib import Path
    p = Path(__file__).resolve().parents[3] / "data" / "processed" / "models" / "et0_backtest.json"
    if not p.exists():
        raise HTTPException(404, "Run: python -m backend.app.models.forecast")
    return envelope(json.loads(p.read_text()), "model", "ARIMA ET0 forecast backtest on held-out 2021-2025")


@router.get("/demand/kc-compare")
def kc_compare():
    """Monthly mean Kc per zone: satellite NDVI vs FAO-56 calendar (2015-2026, NDVI days only)."""
    sat = svc.demand_history("ndvi")
    cal = svc.demand_history("calendar")[["date", "zone_id", "kc"]].rename(columns={"kc": "kc_calendar"})
    d = sat[sat["kc_source"] == "ndvi"][["date", "zone_id", "kc"]].rename(columns={"kc": "kc_ndvi"}).merge(cal, on=["date", "zone_id"])
    d["month"] = d["date"].dt.month
    g = d.groupby(["zone_id", "month"])[["kc_ndvi", "kc_calendar"]].mean().round(3).reset_index()
    allz = d.groupby("month")[["kc_ndvi", "kc_calendar"]].mean().round(3).reset_index()
    return envelope({"by_zone": g.to_dict(orient="records"), "command": allz.to_dict(orient="records")}, "model",
                    "MODIS NDVI Kc (Kamble et al. 2013) vs assumed FAO-56 crop calendar")


@router.get("/ndvi/zones")
def ndvi_zones(start: str = "2015-01-01", end: str = "2026-12-31"):
    from ..data_store import ndvi_kc
    d = ndvi_kc()
    d = d[(d["date"] >= start) & (d["date"] <= end)]
    return envelope(_rec(d), "verified", "MODIS MOD13Q1.061 NDVI via AppEEARS; Kc = 1.457·NDVI − 0.1725 (Kamble et al. 2013)")


@router.get("/reservoir/observed")
def reservoir_observed_series(start: str = "2009-01-01", end: str = "2026-12-31"):
    from ..data_store import reservoir_observed
    r = reservoir_observed()
    r = r[(r["date"] >= start) & (r["date"] <= end)]
    return envelope(_rec(r), "verified", "India-WRIS daily (2009–Dec 2023) + CWC weekly bulletin (to May 2025); gross storage")


@router.get("/reservoir/series")
def reservoir_series(start: str = "2025-01-01", end: str = "2026-06-29"):
    r = svc.reservoir_history()
    r = r[(r["date"] >= start) & (r["date"] <= end)]
    return envelope(_rec(r), "simulated", "Rain-runoff + mass balance simulation; restarts from the last verified reading")
