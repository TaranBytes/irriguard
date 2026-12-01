# Irriguard progress

_Updated with every meaningful change. Newest entries at the top of the log._

## Rebuild plan (2 – 6 Dec 2026, end-sem demo)

**Day 1: foundation and real data**
- [x] New repo in this folder; data, QC and scripts copied from `major proj/data`; old docs kept in `reference/`
- [x] Python env, FastAPI skeleton, response envelope with provenance
- [x] FAO-56 ET0 from NASA POWER (dew-point bias-corrected) + IMERG rainfall, served at `/api/weather/*`
- [x] Visual direction: static mockups rejected as too basic; building real animated screens instead (dark satellite console)
- [x] New frontend scaffold: Vite + React 19 + TS, Tailwind v4, Motion, MapLibre + deck.gl, Recharts, TanStack Query
- [x] Overview screen v1 (animated satellite map, flowing canals, 3D zones, count-up KPIs, real ET0/rain chart)
- [x] PostgreSQL 18 + PostGIS 3.7 installed (Homebrew)
- [x] Processed data and zones loaded into Postgres; API reads from it (`/api/geo/zones` served by PostGIS)

**Day 2–3: models**
- [ ] Crop demand: ETc = Kc × ET0, effective rain, zone demand (Kc from FAO-56 tables, labelled literature)
- [ ] Reservoir: ingest India-WRIS storage if downloaded; else simulated series, clearly labelled
- [ ] Forecast: ARIMA/Prophet inflow or rainfall, with a backtest against a naive baseline
- [ ] Release optimiser (scipy/PuLP): meet demand subject to storage, MDDL and canal capacity
- [ ] API endpoints for demand, forecast, recommendation, scenario

**Day 4–5: all screens, evaluation, demo prep**
- [ ] All screens in the new UI wired to the API, animated
- [ ] Baseline comparison: fixed schedule vs optimiser
- [ ] Demo guide, README, this file

## Decisions

- 2026-12-02: rebuild lives in `~/Desktop/irriguard major`; old `~/Desktop/irriguard` and `~/Desktop/major proj` left untouched as reference.
- 2026-12-02: frontend rebuilt from scratch (animated, industry-standard look), not a polish of the mid-sem UI.
- 2026-12-02: deadline is the end-sem demo; 5 days total (to Sat 6 Dec).
- 2026-12-02: use PostgreSQL + PostGIS (as in the SRS). Installed by Claude via Homebrew.
- 2026-12-02: NDVI recommended (only satellite input); depends on Sahib doing the AppEEARS download.
- 2026-12-02: UI style: dark satellite console, floating glass panels, Geist type, every number carries a provenance badge.

## Waiting on Sahib

- India-WRIS Ukai daily level/storage (`data/MANUAL_STEPS.md` step 1). Until then the reservoir part runs on simulated data.
- AppEEARS NDVI (step 3), IMD rainfall (step 2, optional).
- Feedback on Overview v1 (`media/overview-v1.webm`).
- Disk space: the Mac had ~4 GB free after installs.

## Log

### 2026-12-02 (evening)
- New frontend in `frontend/`. Overview: satellite basemap (Esri) with fly-in camera, schematic Tapi river and canals with animated flow particles, prototype zones extruded by demand and coloured by stress, hover cards, glass panels with count-up numbers, animated reservoir tank with MDDL line, demand-met ring, and a real 2026 ET0 vs IMERG rain chart from the API. Shared-layout nav rail and page transitions.
- Real values on screen: ET0 latest (4.8 mm/d, 29 Jun 2026) and 30-day rain (122 mm to 14 Sep 2026). Release, storage, demand and inflow are simulated and badged.
- Installed PostgreSQL 18 + PostGIS 3.7 (Homebrew PostGIS does not support 17, so 17 was removed); Homebrew cache cleaned.
- Database `irriguard`: `weather_daily` (9,754 rows), `et0_point_daily` (38,708), `zones` (6, PostGIS polygons, areas 31–50 kha computed with ST_Area), `reservoir_daily` (empty until India-WRIS). Schema in `backend/app/db/schema.sql`, loader `backend/app/db/load.py`. 4 tests pass.

### 2026-12-02
- Set up repo, imported raw data (NASA POWER, IMERG, GSOD), scripts, QC report.
- Built `backend/app/pipeline` (FAO-56 ET0, command-area daily series → `data/processed/`). Mean annual ET0 2001–2025: 1897 mm (range 1743–2015); monthly peak 8.3 mm/day in May, low 3.3 mm/day in Aug. Rain is 95 % June–Sept.
- FastAPI app with `/api/health`, `/api/meta/data`, `/api/weather/{daily,climatology,annual}`; 3 tests pass.
