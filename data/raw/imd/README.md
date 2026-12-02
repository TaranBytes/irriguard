# IMD gridded daily rainfall (0.25°)

- **Source:** India Meteorological Department, Pune, gridded rainfall (gauge-based), via `imdlib`. Downloaded 2026-12-02 on Sahib's laptop with `IMD_VARS=rain python scripts/local_fetch_imd.py` (temperatures skipped; NASA POWER already covers them). The 631 MB yearly `.grd` downloads were deleted after cutting.
- **Coverage:** 2000-01-01 → 2025-12-31, no missing days. Command box 4×4 cells, catchment box 9×19 cells (boxes from `../../study_area.yaml`).
- **Files:** `imd_rain_<box>_box.nc` (gridded subset), `imd_rain_<box>_boxmean.csv` (daily box mean, mm), `metadata.json`.
- **Versus GPM IMERG 2001–2025:** command box IMD 1,635 mm/yr vs IMERG 1,417 (IMERG −13 %); catchment IMD 922 vs IMERG 1,054 (IMERG +14 %). Daily r 0.62–0.64, monthly r 0.98–0.99.
- **Use:** primary rainfall in the pipeline (IMERG fills 2026). Recalibrating the inflow model on IMD catchment rain cut storage RMSE from 1,113 to 782 MCM (r 0.89 → 0.93).
