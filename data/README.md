# Irriguard data

Raw downloads for the Ukai reservoir study area, kept untouched, with provenance for each source. Manual download instructions: `MANUAL_STEPS.md`. Quality check: `qc/QC_REPORT.md`.

## Inventory (December 2026)

| Dataset | Folder | Coverage | Notes |
|---|---|---|---|
| Ukai level and storage, daily (India-WRIS) | `raw/india_wris/` | 2009-01-02 → 2023-12-12 | verified |
| Ukai storage, weekly (CWC bulletin) | `raw/cwc/` | loaded 2023-12-21 → 2025-05-08 | verified |
| IMD gridded rainfall | `raw/imd/` | 2000 → 2025 | primary rain |
| GPM IMERG daily rainfall | `raw/imerg/` | 2000-06-01 → 2026-09-14 | satellite estimate; used after 2025 |
| NASA POWER daily weather, 4 command points | `raw/nasa_power/` | from 2000; radiation to 2026-06-29 | dew point bias-corrected |
| NOAA GSOD ground stations | `raw/noaa_gsod/` | Surat 2000–2025 | check on reanalysis |
| MODIS NDVI per zone (AppEEARS) | `raw/appeears/` | 2014-12 → 2026-11 | prototype zones |
| Open-Meteo recent weather and forecast | `raw/openmeteo/` | from 2026-06-30 | refreshed on demand |
| GloFAS river discharge | `raw/glofas/` | reference only | evaluated, not used |
| Fixed limits template | `raw/limits/` | – | unfilled; see `../docs/UKAI_CANAL_FACTS.md` |

## Layout

- `study_area.yaml`: dam point, catchment and command boxes, weather points. **Approximate, `verified: false`.**
- `geo/prototype_zones.geojson`: the app's six prototype zones, exported for AppEEARS. Not official boundaries.
- `raw/<source>/`: untouched downloads, a `README.md` and `metadata.json` (URL, retrieval time, grid cells, units) per source.
- `scripts/`: `fetch_nasa_power.py`, `fetch_imerg.py`, `fetch_gsod.py` (run in the cloud, re-runnable), `local_fetch_imd.py` (run on your laptop), `qc_first_pass.py`.
- `qc/QC_REPORT.md`: date coverage, gaps, units, outliers, station vs reanalysis comparison.

Re-run everything: `pip install xarray zarr s3fs pandas pyyaml netCDF4`, then `python scripts/fetch_nasa_power.py && python scripts/fetch_imerg.py && python scripts/fetch_gsod.py && python scripts/qc_first_pass.py` from this folder.
