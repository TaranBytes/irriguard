# Irriguard

Daily release **decision-support** prototype for Ukai Reservoir (Tapi basin, Gujarat). It recommends canal releases from reservoir state, crop water demand and rainfall. **It never controls the dam.** BTech major project (research prototype).

Repository: https://github.com/TaranBytes/irriguard

Every value in the system carries a provenance label: `verified` (public measured or reanalysis data, or derived from it), `literature` (published coefficients), `model` (output of a model run here) or `simulated` (demo values, used only where real data is not available yet). No ML claim is made where no model runs.

## Layout

| Path | What |
|---|---|
| `backend/` | FastAPI API, data pipeline, models, tests |
| `frontend/` | React UI: Vite, Tailwind v4, Motion, three.js (react-three-fiber), Lenis, MapLibre + deck.gl, Recharts |
| `data/raw/` | Untouched downloads with per-source README and metadata |
| `data/processed/` | Analysis-ready series built by the pipeline |
| `data/qc/QC_REPORT.md` | Data quality check |
| `data/MANUAL_STEPS.md` | Downloads that must be done by hand (India-WRIS, IMD, AppEEARS) |
| `reference/` | Original project brief and docs from the mid-sem prototype |
| `PROGRESS.md` | Running progress log and plan |

## Run the backend

Needs Python 3.9+.

```bash
python3 -m venv backend/.venv
backend/.venv/bin/pip install -r backend/requirements.txt
backend/.venv/bin/python -m backend.app.pipeline.build      # builds data/processed
backend/.venv/bin/python -m backend.app.pipeline.ndvi       # NDVI → daily Kc per zone
backend/.venv/bin/python -m backend.app.db.load             # loads it into Postgres (see Database)
backend/.venv/bin/python -m backend.app.db.load_wris data/raw/india_wris/*.xlsx   # Ukai storage, daily
backend/.venv/bin/python -m backend.app.db.load_cwc                                   # Ukai storage, weekly (CWC)
backend/.venv/bin/uvicorn backend.app.main:app --reload --port 8000
```

API docs then live at http://localhost:8000/docs. Tests: `backend/.venv/bin/python -m pytest -q backend/tests`.

## Run the frontend

Needs Node 20+. Start the backend first (it proxies `/api` to port 8000).

```bash
cd frontend && npm install && npm run dev
```

Open http://localhost:5173. Screens: `/` story, `/console` operator console, `/reservoir`, `/demand`, `/release` (10-day plan + season replay), `/scenarios` (what-if sliders), `/data` (sources and methods), `/guide` (plain-language explanation and units). The basemap and fonts need internet access.

Motion and performance notes: the three.js hero is lazy-loaded and pauses off-screen; phones and low-core devices get a lighter ribbon without cursor effects; `prefers-reduced-motion` turns animation off. In the console, hover or click a zone on the map or in the zone list; particle speed on each canal follows its recommended release.

## Database

PostgreSQL 18 + PostGIS 3.7 via Homebrew. The API connects with `DATABASE_URL` (default `postgresql:///irriguard`).

```bash
brew install postgresql@18 postgis
brew services start postgresql@18
/opt/homebrew/opt/postgresql@18/bin/createdb irriguard
backend/.venv/bin/python -m backend.app.db.load      # creates tables, loads data/processed + zones
```

Tables: `weather_daily`, `et0_point_daily`, `zones` (PostGIS polygons), `reservoir_daily` (India-WRIS daily and CWC weekly readings), `ndvi_zone_daily`.

## How a recommendation is made

1. **Demand (model):** for each zone, ETc = Kc × ET0 (FAO-56). Kc comes from MODIS NDVI (Kc = 1.457·NDVI − 0.1725, Kamble et al. 2013) whenever a cloud-free composite exists, else from an assumed FAO-56 crop calendar. A root-zone bucket (120 mm) stores 80 % of rain; what the crop needs beyond it is the net irrigation requirement, converted to MCM at the canal head with 70 % irrigable area and 45 % overall efficiency.
2. **Forecast:** next 10 days of ET0 from a trained ARIMA(2,0,1) on anomalies (trained 2001–2019, validated on 2021–2025: day-1 error 0.47 mm, 10 % better than climatology over 10 days); rain uses climatology; inflow recedes from today's value. Retrain with `python -m backend.app.models.forecast`.
3. **Optimise (PuLP linear programme):** choose daily releases for both canals over 10 days to minimise unmet demand, keep shortfalls fair across zones, and hold a carry-over reserve for the rest of the dry season, within canal capacity and above the storage floor. Only day 1 is recommended; it is re-solved every day.
4. **Reservoir:** starts from the verified storage on that date when one exists (India-WRIS daily 2009–2023, CWC weekly to May 2025; a reading up to 10 days old is anchored with the modelled change since). Otherwise, and for inflow, a rain-runoff model on IMD catchment rainfall, calibrated against the observed storage (r = 0.93), stands in and is labelled simulated.

The app runs in replay mode: pick any date from 2001 up to the last Open-Meteo refresh and see what Irriguard would have recommended that morning. The default demo date is 13 May 2023 (verified storage, peak demand, left bank at its limit).

## Evaluation

`backend/.venv/bin/python -m backend.app.evaluation.season 2022-10-15 2023-06-15` replays a full irrigation season from verified storage. Result (2022–23; the 2024–25 season gives the same pattern, 50 % less water and 85 % vs 44 % of released water used): Irriguard released 44 % less water than the full-design-allocation schedule, met 91.8 % of crop demand (vs 95.5 %), put 91 % of released water to crop use (vs 53 %) and finished with 2,376 MCM of usable water (vs 986). Irriguard obeys assumed operating rules: canals stay charged at 10 % of capacity in season and gates change at most 20 % of capacity per day. The fixed schedule runs each canal near its design capacity all season; it is a synthetic baseline, not department data.

`backend/.venv/bin/python -m backend.app.evaluation.experiments` (about 4 minutes) re-runs all four seasons (2022–23, 2024–25, 2018–19 dry, 2019–20 wet), a forecast ablation (climatology / normal / perfect) and an efficiency sensitivity (0.35 / 0.45 / 0.60), writing `data/processed/eval_experiments.json`. In the dry year the fixed schedule empties the live storage on 6 Mar 2019 and Irriguard on 11 May (68 % vs 51 % demand met; assumes drought cut of other releases to 3 MCM/day). The weather forecast changes season totals by under 1 %; the saving stays positive for every efficiency tested.

## Data in use

| Data | Source | Coverage | Status |
|---|---|---|---|
| Weather + reference ET (FAO-56) | NASA POWER (MERRA-2, CERES) | 2000-01-01 → 2026-06-29 | verified (reanalysis) |
| Rainfall, command area and catchment | IMD gridded 0.25° (gauge-based), GPM IMERG after 2025 | 2000 → 2026-09-14 | verified |
| Ground check | NOAA GSOD Surat | 2000–2025 | verified |
| Crop greenness (NDVI) per zone → crop factor | NASA MODIS MOD13Q1.061 via AppEEARS | 2014-12 → 2026-11, 16-day | verified |
| Ukai level and storage | India-WRIS (Gujarat agency) daily, then CWC weekly bulletin | 2009-01-02 → 2023-12-12 daily, 2023-12-21 → 2025-05-08 weekly | verified |
| Ukai FRL 105.156 m; 7,414 MCM gross, 684 MCM dead, 6,730 MCM usable | India-WRIS; Gujarat NWRWS Dept | – | verified |
| Ukai inflow | calibrated rain-runoff model on IMD catchment rain (IMERG and Open-Meteo after 2025) | 2000 → 2026 | model |
| MDDL 82.30 m (dead-storage level) | SANDRP Ukai flood report (2006); Gujarat NWRWS | – | literature |
| Canal design capacities: left bank 120.6 (Ukai 35 + Kakrapar 85.6), right bank 70.2 m³/s | Gujarat NWRWS Dept, IOSR-JMCE 2014, IJIRST 2015 (`docs/UKAI_CANAL_FACTS.md`) | – | literature |
| Canal releases | none published; fixed-schedule baseline is synthetic, total outflow inferred by mass balance | – | synthetic / inferred |

### Method notes

- ET0 uses FAO-56 Penman–Monteith (Allen et al. 1998) with Ra from POWER `TOA_SW_DWN`. MERRA-2 dew point is 3.79 °C drier than the Surat station, so dew point is bias-corrected by +3.79 °C (capped at Tmin). The uncorrected value is kept as `et0_raw_mm`.
- The four command points fall in two MERRA-2 cells, so the command-area series is a plain mean.
- Study-area boxes and zones are approximate (`data/study_area.yaml`, `verified: false`).

## Today mode
Real recent weather and a 10-day forecast (Open-Meteo, calibrated to our ET0 and IMD rain) drive the plan when the replay date is today.
The Console's weather cards and chart use the same cached Open-Meteo days and are badged Model. Refresh with `backend/.venv/bin/python -m backend.app.pipeline.openmeteo` or the Refresh button on the Console. Works offline from cached files.
