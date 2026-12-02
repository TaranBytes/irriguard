# GloFAS river discharge near Ukai (Open-Meteo Flood API)

- **File:** `glofas_ukai_upstream_cell.json`: daily modelled river discharge (m³/s), 2001-01-01 → 2026-12-03, for the grid cell just upstream of Ukai dam (requested 21.275 N, 73.675 E; the API snaps to its own 0.05° grid).
- **Source:** Open-Meteo Flood API (https://flood-api.open-meteo.com), which serves Copernicus GloFAS river-discharge reanalysis and forecast. **Modelled, not measured.** Retrieved 2026-12-02/03.
- **Cell choice:** scanned a 5 × 10 grid around the dam for Aug–mid-Sep 2024 and took a channel cell upstream of the dam (mean ≈ 3,800 m³/s; the three highest cells were within 2 %).
- **Validation (2026-12-03), not adopted for inflow:**
  - Driving the storage balance with GloFAS discharge reproduces the real India-WRIS storage 2009–2023 only after scaling it by 0.4 (RMSE 832 MCM, r 0.92). The rain-runoff model on IMD rain does as well without any scaling trick (RMSE 816 MCM, r 0.93).
  - Raw mean discharge is 17.4 BCM a year vs 8.6 BCM from the rain-runoff model; the storage record cannot confirm either because flood water is spilled.
  - On two reported flood days GloFAS is closer to the news figures than our model: 19 Aug 2025 reported ≈3,615 m³/s (GloFAS 1,999; rain-runoff 853), 29 Sep 2025 reported ≈5,862 m³/s (GloFAS 2,747; rain-runoff 923). Both underestimate floods.
- **Use:** reference only. Its value would be as a flood-peak indicator or, with bias correction, for forward-looking inflow.
