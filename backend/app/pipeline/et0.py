"""FAO-56 Penman-Monteith reference evapotranspiration (ET0), daily.

Reference: Allen et al. (1998), FAO Irrigation and Drainage Paper 56, eq. 6.
Inputs come from NASA POWER (MERRA-2 weather + CERES/SRB radiation).
Extraterrestrial radiation Ra is taken from POWER's TOA_SW_DWN instead of
being recomputed from latitude and day of year.
"""
from __future__ import annotations

import numpy as np
import pandas as pd

W_M2_TO_MJ = 0.0864  # daily-mean W/m2 -> MJ/m2/day
SIGMA = 4.903e-9  # Stefan-Boltzmann, MJ K-4 m-2 day-1


def sat_vp(t_c):
    """Saturation vapour pressure, kPa (FAO-56 eq. 11)."""
    return 0.6108 * np.exp(17.27 * t_c / (t_c + 237.3))


def et0_fao56(
    tmean, tmax, tmin, tdew, u2, pressure_kpa, rs_mj, ra_mj, elevation_m=10.0
):
    """Daily grass-reference ET0 in mm/day. All args are arrays/Series."""
    es = (sat_vp(tmax) + sat_vp(tmin)) / 2.0
    ea = sat_vp(tdew)
    vpd = np.clip(es - ea, 0, None)
    delta = 4098 * sat_vp(tmean) / (tmean + 237.3) ** 2
    gamma = 0.000665 * pressure_kpa

    rso = (0.75 + 2e-5 * elevation_m) * ra_mj
    rs_rso = np.clip(rs_mj / rso, 0.25, 1.0)
    rns = (1 - 0.23) * rs_mj
    rnl = (
        SIGMA
        * ((tmax + 273.16) ** 4 + (tmin + 273.16) ** 4)
        / 2
        * (0.34 - 0.14 * np.sqrt(ea))
        * (1.35 * rs_rso - 0.35)
    )
    rn = rns - rnl  # soil heat flux G ~ 0 for daily steps

    num = 0.408 * delta * rn + gamma * (900 / (tmean + 273)) * u2 * vpd
    den = delta + gamma * (1 + 0.34 * u2)
    return np.clip(num / den, 0, None)


def compute_point_et0(weather: pd.DataFrame, radiation: pd.DataFrame, dew_bias_c: float = 0.0) -> pd.DataFrame:
    """Join POWER weather + radiation for one point and return daily ET0.

    dew_bias_c is added to MERRA-2 dew point (QC showed MERRA-2 is 3.79 C
    drier than the Surat GSOD station). Dew point is capped at Tmin.
    """
    df = weather.merge(radiation, on="date", how="inner")
    tdew = np.minimum(df["T2MDEW"] + dew_bias_c, df["T2M_MIN"])
    out = pd.DataFrame({"date": df["date"]})
    out["et0_mm"] = et0_fao56(
        tmean=df["T2M"],
        tmax=df["T2M_MAX"],
        tmin=df["T2M_MIN"],
        tdew=tdew,
        u2=df["WS2M"],
        pressure_kpa=df["PS"] / 10.0,  # hPa -> kPa
        rs_mj=df["ALLSKY_SFC_SW_DWN"] * W_M2_TO_MJ,
        ra_mj=df["TOA_SW_DWN"] * W_M2_TO_MJ,
    ).round(3)
    out["tmean_c"] = df["T2M"].round(2)
    out["tmax_c"] = df["T2M_MAX"].round(2)
    out["tmin_c"] = df["T2M_MIN"].round(2)
    out["rh_pct"] = df["RH2M"].round(1)
    out["wind2m_ms"] = df["WS2M"].round(2)
    out["solar_mj"] = (df["ALLSKY_SFC_SW_DWN"] * W_M2_TO_MJ).round(2)
    return out
