"""Download NOAA GSOD (Global Summary of the Day) station files for IMD
synoptic stations in and around the Ukai command area and upper Tapi catchment.

Source: public AWS bucket s3://noaa-gsod-pds (https://noaa-gsod-pds.s3.amazonaws.com),
one CSV per station per year, saved untouched. Station list from
https://noaa-isd-pds.s3.amazonaws.com/isd-history.csv.
GSOD units are imperial (deg F, knots, inches); missing = 9999.9 / 999.9 / 99.99.
"""
import datetime as dt, json, pathlib, urllib.request, urllib.error

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / "raw" / "noaa_gsod"
STATIONS = {
    # id: (name, role)
    "42840099999": ("SURAT", "command area"),
    "42841099999": ("BROACH (Bharuch)", "command area edge"),
    "42915099999": ("BULSAR (Valsad)", "south of command area"),
    "42846099999": ("NANDURBAR", "catchment"),
    "42851099999": ("JALGAON", "catchment"),
    "42849099999": ("KHARGONE", "catchment edge"),
    "42855099999": ("KHANDWA", "catchment"),
    "42860099999": ("BETUL", "upper catchment"),
    "42925099999": ("MALEGAON", "catchment (Girna)"),
    "42931099999": ("BULDANA", "catchment (Purna)"),
    "42933099999": ("AKOLA", "catchment (Purna)"),
    "42937099999": ("AMRAOTI", "upper catchment (Purna)"),
}
YEARS = range(2000, 2026)
log = {"source": "https://noaa-gsod-pds.s3.amazonaws.com/<year>/<station>.csv",
       "retrieved_utc": dt.datetime.utcnow().isoformat(timespec="seconds"), "stations": {}}
for sid, (name, role) in STATIONS.items():
    d = OUT / sid
    d.mkdir(parents=True, exist_ok=True)
    got, missing = [], []
    for y in YEARS:
        url = f"https://noaa-gsod-pds.s3.amazonaws.com/{y}/{sid}.csv"
        try:
            data = urllib.request.urlopen(url, timeout=60).read()
            (d / f"{y}.csv").write_bytes(data)
            got.append(y)
        except urllib.error.HTTPError:
            missing.append(y)
    log["stations"][sid] = {"name": name, "role": role, "years_downloaded": got, "years_absent": missing}
    print(sid, name, len(got), "years; absent:", missing)
json.dump(log, open(OUT / "metadata.json", "w"), indent=2)
