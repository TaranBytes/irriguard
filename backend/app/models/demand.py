"""Zone crop water demand.

For each zone and day:
  ETc  = Kc_zone × ET0                       (FAO-56 single crop coefficient)
  soil bucket S (mm, capacity TAW): S += 0.8 × P, overflow drains;
  crop draws ETc from S first; what S cannot supply is the net irrigation
  requirement NIR (mm). Irrigation is assumed to meet NIR.
  Gross volume (MCM) = NIR × irrigated area (ha) × 10 m³ ÷ η ÷ 1e6

Assumptions (all shown in the API response):
  TAW = 120 mm (medium-deep black cotton soils, ~150 mm/m over 0.8 m roots)
  effective-rain factor 0.8
  irrigable fraction of zone area 0.70
  overall efficiency η = 0.45 (canal-to-field, within the 40–57 % range
  cited for Indian canal systems in the project brief)
"""
from __future__ import annotations

import numpy as np
import pandas as pd

from .crops import ZONE_CANAL, ZONE_CROPS, zone_kc

TAW_MM = 120.0
RAIN_FACTOR = 0.8
IRRIGABLE_FRACTION = 0.70
EFFICIENCY = 0.45

ASSUMPTIONS = {
    "method": "FAO-56 single Kc × ET0 with a daily root-zone bucket",
    "taw_mm": TAW_MM,
    "effective_rain_factor": RAIN_FACTOR,
    "irrigable_fraction": IRRIGABLE_FRACTION,
    "efficiency": EFFICIENCY,
    "kc_source": "MODIS NDVI (MOD13Q1.061) via Kc = 1.457·NDVI − 0.1725 (Kamble et al. 2013) where a usable composite exists; FAO-56 crop calendar otherwise",
    "crop_calendar": "assumed for prototype zones (fallback only)",
}


def zone_demand(weather: pd.DataFrame, zone: str, area_ha: float, kc_sat: pd.Series | None = None) -> pd.DataFrame:
    """kc_sat: optional daily satellite Kc for this zone (index = date). Used where
    available; the FAO-56 crop calendar fills the gaps (mostly cloudy monsoon weeks)."""
    df = weather[["date", "et0_mm", "command_rain_mm"]].dropna().reset_index(drop=True)
    kc_cal = zone_kc(zone, df["date"])
    if kc_sat is not None and len(kc_sat):
        sat = kc_sat.reindex(df["date"]).to_numpy()
        kc = np.where(np.isnan(sat), kc_cal, sat)
        src = np.where(np.isnan(sat), "calendar", "ndvi")
    else:
        kc, src = kc_cal, np.full(len(df), "calendar")
    etc = kc * df["et0_mm"].to_numpy()
    rain = df["command_rain_mm"].to_numpy() * RAIN_FACTOR
    s = TAW_MM / 2
    nir = np.empty(len(df))
    soil = np.empty(len(df))
    for i in range(len(df)):
        s = min(TAW_MM, s + rain[i])
        use = min(s, etc[i])
        s -= use
        nir[i] = etc[i] - use
        soil[i] = s
    irrigated = area_ha * IRRIGABLE_FRACTION
    out = pd.DataFrame(
        {
            "date": df["date"],
            "zone_id": zone,
            "canal": ZONE_CANAL[zone],
            "kc": np.round(kc, 3),
            "kc_source": src,
            "et0_mm": df["et0_mm"].round(2),
            "etc_mm": etc.round(2),
            "eff_rain_mm": rain.round(2),
            "soil_mm": soil.round(1),
            "nir_mm": nir.round(2),
            "gross_mcm": (nir * irrigated * 10 / EFFICIENCY / 1e6).round(4),
        }
    )
    return out


def all_zones(weather: pd.DataFrame, areas: dict[str, float], kc_sat: pd.DataFrame | None = None) -> pd.DataFrame:
    def sat_for(z):
        if kc_sat is None or kc_sat.empty:
            return None
        return kc_sat[kc_sat["zone_id"] == z].set_index("date")["kc_ndvi"]
    return pd.concat([zone_demand(weather, z, areas[z], sat_for(z)) for z in ZONE_CROPS], ignore_index=True)
