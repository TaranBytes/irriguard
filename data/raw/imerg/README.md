# GPM IMERG daily rainfall (catchment and command-area boxes)

- **What:** daily precipitation (mm/day) on a 0.1° grid. `imerg_daily_<box>_box.nc` holds the untouched grid cut to each box; `imerg_daily_<box>_boxmean.csv` is the plain unweighted box mean.
- **Why:** catchment rain for the inflow forecast (B1) and command-area rain `P` for demand (C1), until IMD gridded rainfall is in. Plan lists IMERG as the IMD fallback.
- **Source:** NASA POWER's IMERG daily Zarr store, `s3://nasa-power/imerg/temporal/power_imerg_daily_temporal_utc.zarr` (variable `IMERG_PRECTOT`, status "reviewing" in the store).
- **Retrieved:** 2026-10-04 by `scripts/fetch_imerg.py`; attributes in `metadata.json`.
- **Coverage:** 2000-06-01 → 2026-09-14, no missing days. Catchment box 20 × 48 cells, command box 10 × 10 cells.
- **Caveats:** boxes are approximate rectangles (`study_area.yaml`, `verified: false`); the catchment rectangle covers more than the real upper Tapi basin. Satellite estimate, UTC days (IMD uses 03 UTC to 03 UTC days). Not a gauge measurement.
