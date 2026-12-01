# NOAA GSOD station observations

- **What:** daily summaries from IMD synoptic stations as distributed by NOAA's Global Summary of the Day: mean/max/min temperature, dew point, wind, pressure, visibility, precipitation. One folder per station (`<USAF><WBAN>`), one untouched CSV per year.
- **Why:** real ground observations to check NASA POWER (temperature, dew point, wind) before ET0 is computed.
- **Source:** public AWS bucket `noaa-gsod-pds` (https://noaa-gsod-pds.s3.amazonaws.com/<year>/<station>.csv); station list from https://noaa-isd-pds.s3.amazonaws.com/isd-history.csv. Format docs: https://www.ncei.noaa.gov/data/global-summary-of-the-day/doc/readme.txt
- **Retrieved:** 2026-10-04 by `scripts/fetch_gsod.py`; per-station years in `metadata.json`.
- **Useful stations:** Surat 42840099999 (command area, 2000–2025, 9,238 days) and Akola 42933099999 (Purna sub-basin, 2003–2025). Buldana and Amraoti only from 2017. Khargone, Khandwa and Betul have a single day each and can be ignored. Bharuch, Valsad, Nandurbar, Jalgaon and Malegaon are not in GSOD for 2000–2025.
- **Units and codes:** imperial (°F, knots, inches, miles). Missing = 9999.9 (temperature, pressure), 999.9 (wind, visibility), 99.99 (precipitation). Precipitation is not reliable for totals: unreported days are often 0.00 with flag `I`.
