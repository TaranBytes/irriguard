"""Crop coefficients and the assumed crop calendar for the Ukai-Kakrapar command.

Kc values and stage lengths: FAO-56 (Allen et al. 1998), Tables 11 and 12.
Crop shares per zone and planting dates are ASSUMPTIONS for the prototype
(provenance "literature" for Kc, "assumed" for the calendar) until NDVI or
district crop statistics replace them.
"""
from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import pandas as pd


@dataclass(frozen=True)
class Crop:
    name: str
    plant_doy: int               # day of year the season starts
    stages: tuple[int, int, int, int]  # ini, dev, mid, late (days)
    kc: tuple[float, float, float]     # Kc_ini, Kc_mid, Kc_end


CROPS: dict[str, Crop] = {
    # Sugarcane treated as a 365-day ratoon cycle starting mid-January
    "sugarcane": Crop("Sugarcane", 15, (30, 60, 180, 95), (0.40, 1.25, 0.75)),
    # Rabi wheat sown mid-November (FAO-56 Central India stage lengths)
    "wheat": Crop("Wheat (rabi)", 320, (30, 40, 50, 30), (0.40, 1.15, 0.25)),
    # Kharif paddy transplanted late June
    "paddy": Crop("Paddy (kharif)", 172, (30, 30, 60, 30), (1.05, 1.20, 0.90)),
    # Summer vegetables / groundnut, February to May
    "summer": Crop("Summer vegetables", 32, (25, 35, 45, 25), (0.50, 1.10, 0.75)),
}

# Share of each zone's area under each crop (rest is fallow / non-irrigated).
# Assumed for the prototype; sugarcane dominates the Ukai-Kakrapar command.
ZONE_CROPS: dict[str, dict[str, float]] = {
    "A": {"sugarcane": 0.40, "wheat": 0.20, "paddy": 0.20, "summer": 0.10},
    "B": {"sugarcane": 0.55, "wheat": 0.10, "paddy": 0.15, "summer": 0.10},
    "C": {"sugarcane": 0.35, "wheat": 0.25, "paddy": 0.20, "summer": 0.10},
    "D": {"sugarcane": 0.60, "wheat": 0.05, "paddy": 0.20, "summer": 0.10},
    "E": {"sugarcane": 0.45, "wheat": 0.20, "paddy": 0.20, "summer": 0.05},
    "F": {"sugarcane": 0.30, "wheat": 0.30, "paddy": 0.15, "summer": 0.10},
}

# Which canal serves each zone (schematic). Department gross command: left bank 368,410 ha vs
# right bank 100,220 ha (21 % right). The right bank (Kakrapar RBMC, 70 m3/s) is represented by the
# north-east zone C (19 % of zone area); the other five zones are served by the left-bank canals.
ZONE_CANAL = {"A": "lbc", "B": "lbc", "C": "rbc", "D": "lbc", "E": "lbc", "F": "lbc"}


def kc_curve(crop: Crop, doy: np.ndarray) -> np.ndarray:
    """FAO-56 four-stage Kc for each day of year; 0 outside the season."""
    ini, dev, mid, late = crop.stages
    kc_ini, kc_mid, kc_end = crop.kc
    t = (doy - crop.plant_doy) % 365
    k = np.zeros_like(t, dtype=float)
    k = np.where(t < ini, kc_ini, k)
    m = (t >= ini) & (t < ini + dev)
    k = np.where(m, kc_ini + (t - ini) / dev * (kc_mid - kc_ini), k)
    m = (t >= ini + dev) & (t < ini + dev + mid)
    k = np.where(m, kc_mid, k)
    m = (t >= ini + dev + mid) & (t < ini + dev + mid + late)
    k = np.where(m, kc_mid + (t - ini - dev - mid) / late * (kc_end - kc_mid), k)
    return np.where(t < sum(crop.stages), k, 0.0)


def zone_kc(zone: str, dates: pd.Series) -> np.ndarray:
    doy = dates.dt.dayofyear.to_numpy()
    return sum(share * kc_curve(CROPS[c], doy) for c, share in ZONE_CROPS[zone].items())
