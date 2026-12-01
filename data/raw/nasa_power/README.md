# NASA POWER daily weather (command-area points)

- **What:** daily 2 m temperature (mean/max/min), dew point, RH, humidity, wind at 2 m and 10 m, surface pressure, precipitation, MERRA-2 soil wetness and ET (`*_merra2.csv`); daily shortwave/longwave radiation (`*_srb.csv` for 2000, `*_syn1deg.csv` for 2001 on).
- **Why:** inputs for FAO-56 Penman–Monteith ET0 (plan item C2).
- **Source:** NASA POWER Analysis-Ready Data, public AWS bucket `s3://nasa-power` (Zarr stores `merra2/temporal/power_merra2_daily_temporal_lst.zarr`, `srb/...`, `syn1deg/...`). Same data the power.larc.nasa.gov API serves; the API host is blocked from the cloud sandbox, the bucket is not. Docs: https://power.larc.nasa.gov/docs/
- **Retrieved:** 2026-10-04 by `scripts/fetch_nasa_power.py`. Exact grid cells, variable units and store attributes are in `metadata.json`.
- **Coverage:** MERRA-2 2000-01-01 → 2026-08-31; SRB 2000; SYN1deg 2001-01-01 → 2026-06-29. No missing days inside these ranges.
- **Method:** nearest grid cell to each point in `../../study_area.yaml`, values unchanged. Trailing placeholder days (the store runs to 2029) were dropped.
- **Caveats:** MERRA-2 cells are 0.5° × 0.625°: Bardoli, Surat and Navsari share one cell, Kakrapar is in the cell to the north. MERRA-2 dew point is about 3.8 °C drier than the Surat station (see `../../qc/QC_REPORT.md`), which would push ET0 up in winter and pre-monsoon. Model/reanalysis data, not a Ukai measurement.
