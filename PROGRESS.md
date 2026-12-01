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
- [x] Crop demand: FAO-56 Kc × real ET0 with a root-zone bucket and effective rain, per zone (`backend/app/models/demand.py`)
- [x] Reservoir: simulated rain-runoff + mass balance driven by real IMERG catchment rain (`models/reservoir.py`), labelled simulated; India-WRIS will replace it
- [ ] Forecast: ARIMA/Prophet vs current persistence-climatology blend, with a backtest
- [x] Release optimiser: PuLP LP over a 10-day receding horizon, canal capacity, storage floor, carry-over hedging, equity term (`models/optimise.py`)
- [x] API: `/api/decision`, `/api/demand/{series,zones}`, `/api/reservoir/series`, `/api/meta/dates`
- [x] Overview wired to the model with a replay-date picker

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
- 2026-12-02: UI style v1 (dark satellite console) rejected by Sahib as not creative enough. v2 follows his reference (oftasked.vercel.app): light-first editorial look, huge type with a blue italic serif accent (Inter + Instrument Serif), 3D water ribbon hero, scroll-driven animations, floating pill navbar, soft bento cards, dark-mode toggle.

## Known limitations

- ET0 from MERRA-2 is high in the dry season (April mean 8.1 mm/d after the dew-point fix; published values for Surat are nearer 6–7). Next: check against IMD or published Surat ET0 and calibrate wind/radiation if needed.
- Crop shares per zone and planting dates are assumptions; Kc values are FAO-56 literature values.
- Reservoir parameters (capacity 6,600 MCM, FRL, MDDL, canal capacities 110/70 m³/s) are demo reference values. Simulated storage rarely falls below 45 %, so the hedging logic is shown through the scenario controls.
- Weather ends 29 Jun 2026, so the app runs in replay mode (pick a past date) instead of "today".

## Waiting on Sahib

- India-WRIS Ukai daily level/storage (`data/MANUAL_STEPS.md` step 1). Until then the reservoir part runs on simulated data.
- AppEEARS NDVI (step 3), IMD rainfall (step 2, optional).
- Feedback on the redesign (`media/redesign-v3.webm`).
- Accounts for India-WRIS and NASA Earthdata, signed in inside the Claude app browser so Claude can run the downloads.
- Disk space: the Mac had ~4 GB free after installs.

## Log

### 2026-12-03 (night, IST), redesign
- New Story landing page `/`: three.js ribbon of glass blades twisting along an S-curve (follows the mouse and the scroll), word-by-word headline reveal, Lenis smooth scroll, count-up stat cards on real numbers, scroll-lit statement paragraph, How-it-works steps, 25-year climate chart, provenance explainer.
- Console `/console` rebuilt as a bento grid: editorial headline ("Release 174 m³/s today."), rounded satellite map card, canal and storage cards, KPI row, animated zone supply bars, 150-day ET/rain chart. Light and dark themes.
- Navigation moved from a side rail to a floating pill navbar with a shared-layout active indicator.

### 2026-12-03 (night, IST)
- Demand model: zone Kc from an assumed crop calendar (sugarcane, rabi wheat, kharif paddy, summer vegetables) × real ET0, 120 mm root-zone bucket, 0.8 effective-rain factor, 70 % irrigable, η = 0.45. Command total peaks at ~20 MCM/day in April, ~2.8 BCM/year.
- Simulated reservoir: linear-reservoir runoff from IMERG catchment rain (c = 0.22, k = 0.93) gives ~14.4 BCM/year mean inflow.
- Optimiser (PuLP/CBC): minimises normalised shortage + equity (max fraction short) + hedging gap to a carry-over target (80 % of normal demand until mid-June onset) + tiny release cost. Reports binding constraints. Example 15 Apr 2026: 174 m³/s (LBC 104, RBC 70 at capacity), 80 % of demand met, the three RBC zones short.
- Overview now shows the model result for any replay date (2001 → 29 Jun 2026). 6 backend tests pass.

### 2026-12-02 (evening)
- New frontend in `frontend/`. Overview: satellite basemap (Esri) with fly-in camera, schematic Tapi river and canals with animated flow particles, prototype zones extruded by demand and coloured by stress, hover cards, glass panels with count-up numbers, animated reservoir tank with MDDL line, demand-met ring, and a real 2026 ET0 vs IMERG rain chart from the API. Shared-layout nav rail and page transitions.
- Real values on screen: ET0 latest (4.8 mm/d, 29 Jun 2026) and 30-day rain (122 mm to 14 Sep 2026). Release, storage, demand and inflow are simulated and badged.
- Installed PostgreSQL 18 + PostGIS 3.7 (Homebrew PostGIS does not support 17, so 17 was removed); Homebrew cache cleaned.
- Database `irriguard`: `weather_daily` (9,754 rows), `et0_point_daily` (38,708), `zones` (6, PostGIS polygons, areas 31–50 kha computed with ST_Area), `reservoir_daily` (empty until India-WRIS). Schema in `backend/app/db/schema.sql`, loader `backend/app/db/load.py`. 4 tests pass.

### 2026-12-02
- Set up repo, imported raw data (NASA POWER, IMERG, GSOD), scripts, QC report.
- Built `backend/app/pipeline` (FAO-56 ET0, command-area daily series → `data/processed/`). Mean annual ET0 2001–2025: 1897 mm (range 1743–2015); monthly peak 8.3 mm/day in May, low 3.3 mm/day in Aug. Rain is 95 % June–Sept.
- FastAPI app with `/api/health`, `/api/meta/data`, `/api/weather/{daily,climatology,annual}`; 3 tests pass.
