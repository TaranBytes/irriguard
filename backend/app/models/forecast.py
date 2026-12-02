"""Trained ET0 forecast: ARIMA on daily anomalies from the seasonal climatology.

ET0_t = clim(doy_t) + a_t,   a_t ~ ARIMA(2,0,1)   (statsmodels SARIMAX)

Train: 2001–2019. Validation (held out, never seen in training): 2021–2025.
Backtest: forecasts of 1–10 days issued every 5 days through the validation years,
compared with (a) climatology and (b) the persistence–climatology blend the
optimiser used before. The fitted parameters are reused with the anomaly history
up to the decision date (no refit, no look-ahead).

Run: backend/.venv/bin/python -m backend.app.models.forecast
Writes data/processed/models/et0_arima.pkl and et0_backtest.json
"""
from __future__ import annotations

import json
import pickle
import warnings
from pathlib import Path

import numpy as np
import pandas as pd
from statsmodels.tsa.statespace.sarimax import SARIMAX

ROOT = Path(__file__).resolve().parents[3]
MODEL_DIR = ROOT / "data" / "processed" / "models"
ORDER = (2, 0, 1)
TRAIN = ("2001-01-01", "2019-12-31")
VALID = ("2021-01-01", "2025-12-31")
H = 10


def climatology(et0: pd.Series) -> pd.Series:
    t = et0[TRAIN[0]:TRAIN[1]]
    c = t.groupby(t.index.dayofyear).mean()
    c = pd.concat([c.iloc[-15:], c, c.iloc[:15]]).rolling(31, center=True).mean().iloc[15:-15]
    c.index = range(1, len(c) + 1)
    return c


def clim_for(c: pd.Series, idx: pd.DatetimeIndex) -> np.ndarray:
    return c.reindex(np.minimum(idx.dayofyear, 365)).to_numpy()


def fit(et0: pd.Series):
    c = climatology(et0)
    anom = (et0 - clim_for(c, et0.index))[TRAIN[0]:TRAIN[1]].asfreq("D").interpolate()
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        res = SARIMAX(anom, order=ORDER, trend="n").fit(disp=False)
    return res, c


def forecast(res, c: pd.Series, et0_hist: pd.Series, origin: pd.Timestamp, h: int = H) -> np.ndarray:
    anom = (et0_hist - clim_for(c, et0_hist.index)).loc[:origin].asfreq("D").interpolate().tail(120)
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        r = res.apply(anom)
        a = r.forecast(h).to_numpy()
    days = pd.date_range(origin + pd.Timedelta(days=1), periods=h)
    return clim_for(c, days) + a


def backtest(et0: pd.Series, res, c) -> dict:
    origins = pd.date_range(VALID[0], pd.Timestamp(VALID[1]) - pd.Timedelta(days=H), freq="5D")
    err = {"arima": [], "climatology": [], "blend": []}
    for o in origins:
        truth = et0.reindex(pd.date_range(o + pd.Timedelta(days=1), periods=H)).to_numpy()
        if np.isnan(truth).any():
            continue
        days = pd.date_range(o + pd.Timedelta(days=1), periods=H)
        clim = clim_for(c, days)
        last7 = et0.loc[:o].tail(7).mean()
        alpha = np.exp(-np.arange(1, H + 1) / 4)
        err["arima"].append(np.abs(forecast(res, c, et0, o) - truth))
        err["climatology"].append(np.abs(clim - truth))
        err["blend"].append(np.abs(alpha * last7 + (1 - alpha) * clim - truth))
    out = {k: np.vstack(v) for k, v in err.items()}
    return {
        "origins": int(len(out["arima"])),
        "mae_by_lead_mm": {k: [round(float(x), 3) for x in v.mean(axis=0)] for k, v in out.items()},
        "mae_10day_mm": {k: round(float(v.mean()), 3) for k, v in out.items()},
        "skill_vs_climatology_pct": round(float((1 - out["arima"].mean() / out["climatology"].mean()) * 100), 1),
        "skill_vs_blend_pct": round(float((1 - out["arima"].mean() / out["blend"].mean()) * 100), 1),
        "train": TRAIN, "validation": VALID, "order": ORDER,
    }


_cache: dict = {}


def load():
    if "m" not in _cache:
        p = MODEL_DIR / "et0_arima.pkl"
        _cache["m"] = pickle.loads(p.read_bytes()) if p.exists() else None
    return _cache["m"]


def main() -> None:
    from ..data_store import command_area_daily
    w = command_area_daily().set_index("date")["et0_mm"].dropna()
    res, c = fit(w)
    bt = backtest(w, res, c)
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    (MODEL_DIR / "et0_arima.pkl").write_bytes(pickle.dumps((res, c)))
    bt["params"] = {k: round(float(v), 4) for k, v in res.params.items()}
    (MODEL_DIR / "et0_backtest.json").write_text(json.dumps(bt, indent=2))
    print(json.dumps(bt, indent=2))


if __name__ == "__main__":
    main()
