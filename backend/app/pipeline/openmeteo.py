"""Today mode data: recent observed-style weather and a 16-day forecast from Open-Meteo.

Open-Meteo (https://open-meteo.com, free, no key) serves ERA5-based archive data (about 5 days behind)
and numerical weather forecasts (ECMWF/ICON blends). This module:

1. downloads archive + forecast for the command area (Bardoli point) and the Upper Tapi catchment
   (3 points), saving the raw JSON in data/raw/openmeteo/ with a timestamp;
2. calibrates against our own series on 2020-2025: monthly ET0 ratio (Open-Meteo ET0 vs our
   FAO-56 ET0), rain bias vs IMD, and forecast skill from the historical-forecast API;
3. writes data/processed/live_weather.csv (30 Jun 2026 -> forecast end) and
   data/processed/openmeteo_calibration.json.

Run (needs internet; the app falls back to the cached files when offline):
    backend/.venv/bin/python -m backend.app.pipeline.openmeteo
"""
from __future__ import annotations

import datetime as dt
import json
import urllib.parse
import urllib.request
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[3]
RAW = ROOT / "data" / "raw" / "openmeteo"
PROC = ROOT / "data" / "processed"
COMMAND = (21.17, 73.11)
CATCHMENT = [(21.5, 74.0), (21.5, 75.5), (21.5, 77.0)]
DAILY = "et0_fao_evapotranspiration,precipitation_sum,temperature_2m_max,temperature_2m_min"
GAP_START = "2026-06-30"  # first day after our NASA POWER radiation series ends
ARCHIVE_LAG_DAYS = 5
# IMERG→IMD-equivalent factors from 2001–2025 annual means (IMD/IMERG): see data/raw/imd/README.md
IMERG_TO_IMD = {"command": 1.154, "catchment": 0.875}


def _get(url: str) -> dict:
    return json.load(urllib.request.urlopen(url, timeout=90))


def _daily(d: dict) -> pd.DataFrame:
    df = pd.DataFrame(d["daily"]).rename(columns={"time": "date"})
    df["date"] = pd.to_datetime(df["date"])
    return df


def archive(lat, lon, start, end) -> dict:
    q = urllib.parse.urlencode({"latitude": lat, "longitude": lon, "start_date": start, "end_date": end, "daily": DAILY, "timezone": "Asia/Kolkata"})
    return _get(f"https://archive-api.open-meteo.com/v1/archive?{q}")


def forecast(lat, lon, past_days=7, forecast_days=16) -> dict:
    q = urllib.parse.urlencode({"latitude": lat, "longitude": lon, "daily": DAILY, "past_days": past_days, "forecast_days": forecast_days, "timezone": "Asia/Kolkata"})
    return _get(f"https://api.open-meteo.com/v1/forecast?{q}")


def historical_forecast(lat, lon, start, end) -> dict:
    q = urllib.parse.urlencode({"latitude": lat, "longitude": lon, "start_date": start, "end_date": end, "daily": "et0_fao_evapotranspiration,precipitation_sum", "timezone": "Asia/Kolkata"})
    return _get(f"https://historical-forecast-api.open-meteo.com/v1/forecast?{q}")


def merged(point, start, today) -> pd.DataFrame:
    """Archive up to today-5, then the forecast API's recent days and its future days."""
    a_end = (today - dt.timedelta(days=ARCHIVE_LAG_DAYS)).isoformat()
    a = _daily(archive(*point, start, a_end))
    f = _daily(forecast(*point))
    f = f[f["date"] > pd.Timestamp(a_end)]
    df = pd.concat([a, f]).drop_duplicates("date").sort_values("date").reset_index(drop=True)
    df["kind"] = np.where(df["date"] <= pd.Timestamp(today), "observed", "forecast")
    return df


def calibrate(today: dt.date) -> dict:
    """Compare Open-Meteo with our own series on 2020-2025."""
    cmd = pd.read_csv(PROC / "command_area_daily.csv", parse_dates=["date"]).set_index("date")
    a = _daily(archive(*COMMAND, "2020-01-01", "2025-12-31")).set_index("date")
    j = pd.concat([cmd["et0_mm"].rename("ours"), a["et0_fao_evapotranspiration"].rename("om")], axis=1).dropna()["2020":"2025"]
    ratio = (j["ours"].groupby(j.index.month).sum() / j["om"].groupby(j.index.month).sum()).round(4)
    out = {
        "et0": {"monthly_ratio_ours_over_om": {int(m): float(v) for m, v in ratio.items()},
                "daily_r": round(float(j.corr().iloc[0, 1]), 3),
                "mean_bias_mm_before": round(float((j["om"] - j["ours"]).mean()), 3)},
    }
    corr = j["om"] * j.index.month.map(ratio.to_dict()).to_numpy()
    out["et0"]["mae_mm_after_ratio"] = round(float((corr - j["ours"]).abs().mean()), 3)
    # rain vs IMD (command box mean vs the point; annual totals)
    imd = pd.read_csv(ROOT / "data" / "raw" / "imd" / "imd_rain_command_boxmean.csv", parse_dates=["date"]).set_index("date")["rain_boxmean"]
    r = pd.concat([imd.rename("imd"), a["precipitation_sum"].rename("om")], axis=1).dropna()["2020":"2025"]
    out["rain_command"] = {"annual_imd_mm": round(float(r["imd"].sum() / 6)), "annual_om_point_mm": round(float(r["om"].sum() / 6)),
                           "daily_r": round(float(r.corr().iloc[0, 1]), 3), "monthly_r": round(float(r.resample("MS").sum().corr().iloc[0, 1]), 3)}
    # forecast skill: archived short-range forecasts vs IMD rain and our ET0, 2023-2025
    h = _daily(historical_forecast(*COMMAND, "2023-01-01", "2025-12-31")).set_index("date")
    clim = imd["2001":"2022"].groupby(imd["2001":"2022"].index.dayofyear).mean()
    hh = pd.concat([imd.rename("imd"), h["precipitation_sum"].rename("fc")], axis=1).dropna()["2023":"2025"]
    hh["clim"] = hh.index.dayofyear.map(clim.to_dict())
    k = pd.concat([cmd["et0_mm"].rename("ours"), h["et0_fao_evapotranspiration"].rename("fc")], axis=1).dropna()["2023":"2025"]
    k["fc_cal"] = k["fc"] * k.index.month.map(ratio.to_dict()).to_numpy()
    cl_et = cmd["et0_mm"]["2001":"2022"]
    k["clim"] = k.index.dayofyear.map(cl_et.groupby(cl_et.index.dayofyear).mean().to_dict())
    out["forecast_skill_2023_2025"] = {
        "rain_daily_r_vs_imd": round(float(hh[["imd", "fc"]].corr().iloc[0, 1]), 3),
        "rain_mae_mm_forecast": round(float((hh["fc"] - hh["imd"]).abs().mean()), 3),
        "rain_mae_mm_climatology": round(float((hh["clim"] - hh["imd"]).abs().mean()), 3),
        "et0_mae_mm_forecast_calibrated": round(float((k["fc_cal"] - k["ours"]).abs().mean()), 3),
        "et0_mae_mm_climatology": round(float((k["clim"] - k["ours"]).abs().mean()), 3),
    }
    out["calibrated_utc"] = dt.datetime.utcnow().isoformat(timespec="seconds")
    return out


def build(today: dt.date | None = None) -> pd.DataFrame:
    today = today or dt.date.today()
    RAW.mkdir(parents=True, exist_ok=True)
    cal = calibrate(today)
    (PROC / "openmeteo_calibration.json").write_text(json.dumps(cal, indent=2))
    ratio = {int(k): v for k, v in cal["et0"]["monthly_ratio_ours_over_om"].items()}

    cmd_pt = merged(COMMAND, GAP_START, today)
    cat = [merged(p, GAP_START, today) for p in CATCHMENT]
    (RAW / f"openmeteo_raw_{today.isoformat()}.json").write_text(json.dumps({
        "retrieved_utc": dt.datetime.utcnow().isoformat(timespec="seconds"), "today": today.isoformat(),
        "command": cmd_pt.assign(date=cmd_pt["date"].dt.strftime("%Y-%m-%d")).to_dict(orient="list"),
        "catchment": [c.assign(date=c["date"].dt.strftime("%Y-%m-%d")).to_dict(orient="list") for c in cat]}))

    df = pd.DataFrame({"date": cmd_pt["date"], "kind": cmd_pt["kind"]})
    df["et0_mm"] = (cmd_pt["et0_fao_evapotranspiration"] * cmd_pt["date"].dt.month.map(ratio)).round(3)
    df["tmax_c"], df["tmin_c"] = cmd_pt["temperature_2m_max"], cmd_pt["temperature_2m_min"]
    df["om_command_rain_mm"] = cmd_pt["precipitation_sum"]
    cat_rain = pd.concat([c.set_index("date")["precipitation_sum"] for c in cat], axis=1).mean(axis=1)
    df["om_catchment_rain_mm"] = df["date"].map(cat_rain.to_dict())
    # IMERG (corrected to IMD level) where it exists, Open-Meteo after
    cad = pd.read_csv(PROC / "command_area_daily.csv", parse_dates=["date"]).set_index("date")
    ime_c = cad["imerg_command_mm"] if "imerg_command_mm" in cad else None
    raw_im = pd.read_csv(ROOT / "data" / "raw" / "imerg" / "imerg_daily_command_boxmean.csv", parse_dates=["date"]).set_index("date").iloc[:, 0]
    raw_ic = pd.read_csv(ROOT / "data" / "raw" / "imerg" / "imerg_daily_catchment_boxmean.csv", parse_dates=["date"]).set_index("date").iloc[:, 0]
    use_im = (df["date"].map(raw_im.to_dict()).notna()) & (df["kind"] == "observed")
    df["command_rain_mm"] = np.where(use_im, df["date"].map(raw_im.to_dict()) * IMERG_TO_IMD["command"], df["om_command_rain_mm"])
    df["catchment_rain_mm"] = np.where(use_im, df["date"].map(raw_ic.to_dict()) * IMERG_TO_IMD["catchment"], df["om_catchment_rain_mm"])
    df["rain_source"] = np.where(use_im, "IMERG (IMD-scaled)", np.where(df["kind"] == "observed", "Open-Meteo archive", "Open-Meteo forecast"))
    df = df.dropna(subset=["et0_mm"]).round(3)
    df.to_csv(PROC / "live_weather.csv", index=False, date_format="%Y-%m-%d")
    (PROC / "live_meta.json").write_text(json.dumps({"today": today.isoformat(), "built_utc": dt.datetime.utcnow().isoformat(timespec="seconds"),
                                                    "first": df["date"].min().strftime("%Y-%m-%d"), "last": df["date"].max().strftime("%Y-%m-%d")}))
    return df


if __name__ == "__main__":
    d = build()
    print(d.tail(20).to_string())
    print(json.dumps(json.loads((PROC / "openmeteo_calibration.json").read_text()), indent=1))
