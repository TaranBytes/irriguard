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
    "kc_source": "FAO-56 Tables 11-12 (literature)",
    "crop_calendar": "assumed for prototype zones",
}


def zone_demand(weather: pd.DataFrame, zone: str, area_ha: float) -> pd.DataFrame:
    df = weather[["date", "et0_mm", "command_rain_mm"]].dropna().reset_index(drop=True)
    kc = zone_kc(zone, df["date"])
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
            "kc": kc.round(3),
            "et0_mm": df["et0_mm"].round(2),
            "etc_mm": etc.round(2),
            "eff_rain_mm": rain.round(2),
            "soil_mm": soil.round(1),
            "nir_mm": nir.round(2),
            "gross_mcm": (nir * irrigated * 10 / EFFICIENCY / 1e6).round(4),
        }
    )
    return out


def all_zones(weather: pd.DataFrame, areas: dict[str, float]) -> pd.DataFrame:
    return pd.concat([zone_demand(weather, z, areas[z]) for z in ZONE_CROPS], ignore_index=True)
