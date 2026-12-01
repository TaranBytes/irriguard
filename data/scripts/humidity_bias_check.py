"""Measure the MERRA-2 dew-point bias against the Surat GSOD station, test a
monthly bias correction on held-out years, and show what the bias does to
FAO-56 reference evapotranspiration (ET0). Standard library only.

Run from data/:  python3 scripts/humidity_bias_check.py
"""
import csv, math, os, statistics as st
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "..", "raw")
LAT, ELEV = 21.17, 13.0          # Surat, approximate
TRAIN_END = 2015                  # calibrate 2000-2015, test 2016-2025

def f2c(f): return (f - 32) * 5 / 9

def load_gsod():
    out = {}
    d = os.path.join(RAW, "noaa_gsod", "42840099999")
    for fn in sorted(os.listdir(d)):
        with open(os.path.join(d, fn)) as fh:
            for r in csv.DictReader(fh):
                dew = float(r["DEWP"])
                if dew > 9000: continue
                out[r["DATE"]] = f2c(dew)
    return out

def load_power():
    rows = {}
    with open(os.path.join(RAW, "nasa_power", "surat_merra2.csv")) as fh:
        for r in csv.DictReader(fh): rows[r["date"]] = r
    rad = {}
    for fn in ("surat_srb.csv", "surat_syn1deg.csv"):
        with open(os.path.join(RAW, "nasa_power", fn)) as fh:
            for r in csv.DictReader(fh):
                v = float(r["ALLSKY_SFC_SW_DWN"])
                if v > -900: rad[r["date"]] = v * 0.0864   # W/m2 -> MJ/m2/day
    return rows, rad

def es(t): return 0.6108 * math.exp(17.27 * t / (t + 237.3))

def et0(tmax, tmin, tdew, u2, rs, doy):
    """FAO-56 Penman-Monteith, daily (Allen et al. 1998, eq. 6)."""
    tmean = (tmax + tmin) / 2
    p = 101.3 * ((293 - 0.0065 * ELEV) / 293) ** 5.26
    gamma = 0.000665 * p
    delta = 4098 * es(tmean) / (tmean + 237.3) ** 2
    e_s = (es(tmax) + es(tmin)) / 2
    e_a = es(tdew)
    phi = math.radians(LAT)
    dr = 1 + 0.033 * math.cos(2 * math.pi * doy / 365)
    dec = 0.409 * math.sin(2 * math.pi * doy / 365 - 1.39)
    ws = math.acos(-math.tan(phi) * math.tan(dec))
    ra = 24 * 60 / math.pi * 0.082 * dr * (ws * math.sin(phi) * math.sin(dec) + math.cos(phi) * math.cos(dec) * math.sin(ws))
    rso = (0.75 + 2e-5 * ELEV) * ra
    rns = 0.77 * rs
    sb = 4.903e-9
    rnl = sb * ((tmax + 273.16) ** 4 + (tmin + 273.16) ** 4) / 2 * (0.34 - 0.14 * math.sqrt(max(e_a, 0))) * (1.35 * min(rs / rso, 1) - 0.35)
    rn = rns - rnl
    return (0.408 * delta * rn + gamma * 900 / (tmean + 273) * u2 * max(e_s - e_a, 0)) / (delta + gamma * (1 + 0.34 * u2))

def main():
    from datetime import date
    gsod = load_gsod()
    power, rad = load_power()
    days = sorted(d for d in gsod if d in power and d in rad)

    # 1. monthly bias, fitted on training years only
    diffs = defaultdict(list)
    for d in days:
        if int(d[:4]) <= TRAIN_END:
            diffs[int(d[5:7])].append(gsod[d] - float(power[d]["T2MDEW"]))
    corr = {m: st.mean(v) for m, v in diffs.items()}
    print("Monthly dew-point correction (station - MERRA-2), fitted 2000-%d, °C:" % TRAIN_END)
    print("  " + "  ".join("%d:%+.1f" % (m, corr[m]) for m in range(1, 13)))

    # 2. evaluate on held-out years
    res = defaultdict(lambda: defaultdict(list))
    for d in days:
        y, m = int(d[:4]), int(d[5:7])
        if y <= TRAIN_END: continue
        r = power[d]
        tmax, tmin, u2 = float(r["T2M_MAX"]), float(r["T2M_MIN"]), float(r["WS2M"])
        raw_dew = float(r["T2MDEW"])
        cor_dew = min(raw_dew + corr[m], tmin)      # dew point cannot exceed Tmin
        stn_dew = min(gsod[d], tmin)
        doy = date(y, m, int(d[8:])).timetuple().tm_yday
        rs = rad[d]
        season = "Rabi (Nov-Mar)" if m in (11, 12, 1, 2, 3) else ("Summer (Apr-May)" if m in (4, 5) else "Monsoon/Oct (Jun-Oct)")
        for key, dew in (("raw", raw_dew), ("corrected", cor_dew), ("station", stn_dew)):
            res[season][key].append(et0(tmax, tmin, dew, u2, rs, doy))
        res[season]["dew_err_raw"].append(raw_dew - gsod[d])
        res[season]["dew_err_cor"].append(cor_dew - gsod[d])

    print("\nHeld-out years %d-2025, Surat:" % (TRAIN_END + 1))
    print("%-22s %8s %8s %8s %8s %10s %10s" % ("season", "ET0 stn", "ET0 raw", "ET0 corr", "n", "raw err %", "corr err %"))
    for s in ("Rabi (Nov-Mar)", "Summer (Apr-May)", "Monsoon/Oct (Jun-Oct)"):
        e = res[s]
        a, b, c = st.mean(e["station"]), st.mean(e["raw"]), st.mean(e["corrected"])
        print("%-22s %8.2f %8.2f %8.2f %8d %+9.1f%% %+9.1f%%" % (s, a, b, c, len(e["station"]), 100 * (b - a) / a, 100 * (c - a) / a))
        print("%-22s dew-point bias raw %+.2f °C, corrected %+.2f °C" % ("", st.mean(e["dew_err_raw"]), st.mean(e["dew_err_cor"])))
    print("\nET0 in mm/day. 'station' uses the Surat dew point with MERRA-2 temperature, wind and CERES radiation,")
    print("so the differences isolate the humidity effect only.")

if __name__ == "__main__":
    main()
