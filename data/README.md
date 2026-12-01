# Irriguard data

Raw downloads for the Ukai reservoir study area, kept untouched, with provenance for each source. Plan: `../docs/DATA_COLLECTION_PLAN.md`. Manual downloads still needed: `MANUAL_STEPS.md`. Quality check: `qc/QC_REPORT.md`.

**Nothing here is a Ukai reservoir measurement yet.** The reservoir series must come from India-WRIS (manual step 1).

## Inventory (2026-10-04)

| # | Dataset | Status | Folder | Coverage | Source / product | Gaps and caveats |
|---|---|---|---|---|---|---|
| 1 | Ukai daily level and storage | Waiting on you | `raw/india_wris/` | – | India-WRIS (blocked here) | Manual step 1 |
| 2 | IMD gridded rainfall and temperature | Waiting on you | `raw/imd/` | – | IMD Pune via imdlib (blocked here) | Manual step 2, script ready |
| 2a | GPM IMERG daily rainfall, catchment and command boxes | **Downloaded** | `raw/imerg/` | 2000-06-01 → 2026-09-14 | NASA POWER IMERG Zarr, s3://nasa-power | No missing days; satellite estimate; boxes approximate |
| 3 | NASA POWER daily weather for ET0, 4 command points | **Downloaded** | `raw/nasa_power/` | 2000-01-01 → 2026-08-31 (radiation to 2026-06-29) | MERRA-2 + CERES SYN1deg/SRB, s3://nasa-power | No missing days; 2 distinct grid cells; dew point 3.8 °C too dry vs Surat station |
| 3a | Ground stations (check on #3) | **Downloaded** | `raw/noaa_gsod/` | Surat 2000–2025 (9,238 days); Akola 2003–2025 | NOAA GSOD, s3://noaa-gsod-pds | Imperial units; rain unreliable; most catchment stations absent |
| 4 | India-WRIS soil moisture and ET | Waiting on you | `raw/india_wris/` | – | India-WRIS (blocked here) | Manual step 4 |
| 5 | MODIS NDVI per zone | Waiting on you | `raw/appeears/` | – | NASA AppEEARS (login) | Manual step 3; zones file ready in `geo/` |
| 6 | Fixed limits (FRL, MDDL, rule curve, canals) | Template only | `raw/limits/ukai_parameters.yaml` | – | Documents | All values null until sourced |

## Layout

- `study_area.yaml`: dam point, catchment and command boxes, weather points. **Approximate, `verified: false`.**
- `geo/prototype_zones.geojson`: the app's six prototype zones, exported for AppEEARS. Not official boundaries.
- `raw/<source>/`: untouched downloads, a `README.md` and `metadata.json` (URL, retrieval time, grid cells, units) per source.
- `scripts/`: `fetch_nasa_power.py`, `fetch_imerg.py`, `fetch_gsod.py` (run in the cloud, re-runnable), `local_fetch_imd.py` (run on your laptop), `qc_first_pass.py`.
- `qc/QC_REPORT.md`: date coverage, gaps, units, outliers, station vs reanalysis comparison.

Re-run everything: `pip install xarray zarr s3fs pandas pyyaml netCDF4`, then `python scripts/fetch_nasa_power.py && python scripts/fetch_imerg.py && python scripts/fetch_gsod.py && python scripts/qc_first_pass.py` from this folder.
