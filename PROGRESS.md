# Irriguard progress

_Updated with every meaningful change. Newest entries at the top of the log._

## 3-day rebuild plan (2 – 4 Dec 2026)

**Day 1: foundation and real data**
- [x] New repo in this folder; data, QC and scripts copied from `major proj/data`; old docs kept in `reference/`
- [x] Python env, FastAPI skeleton, response envelope with provenance
- [x] FAO-56 ET0 from NASA POWER (dew-point bias-corrected) + IMERG rainfall, served at `/api/weather/*`
- [ ] Visual direction chosen by Sahib (mockups)
- [ ] New frontend scaffold (Vite + React + TS, animation library, design tokens)

**Day 2: models**
- [ ] Crop demand: ETc = Kc × ET0, effective rain, zone demand (Kc from FAO-56 tables, labelled literature)
- [ ] Reservoir: ingest India-WRIS storage if downloaded; else simulated series, clearly labelled
- [ ] Forecast: ARIMA/Prophet inflow or rainfall, with a backtest against a naive baseline
- [ ] Release optimiser (scipy/PuLP): meet demand subject to storage, MDDL and canal capacity
- [ ] API endpoints for demand, forecast, recommendation, scenario

**Day 3: UI and evaluation**
- [ ] All screens in the new UI wired to the API, animated
- [ ] Baseline comparison: fixed schedule vs optimiser
- [ ] Demo guide, README, this file

## Decisions

- 2026-12-02: rebuild lives in `~/Desktop/irriguard major`; old `~/Desktop/irriguard` and `~/Desktop/major proj` left untouched as reference.
- 2026-12-02: frontend rebuilt from scratch (animated, industry-standard look), not a polish of the mid-sem UI.
- Pending Sahib: SQLite/files instead of PostgreSQL/PostGIS for now; NDVI skipped unless AppEEARS download is done.

## Waiting on Sahib

- India-WRIS Ukai daily level/storage (`data/MANUAL_STEPS.md` step 1). Until then the reservoir part runs on simulated data.

## Log

### 2026-12-02
- Set up repo, imported raw data (NASA POWER, IMERG, GSOD), scripts, QC report.
- Built `backend/app/pipeline` (FAO-56 ET0, command-area daily series → `data/processed/`). Mean annual ET0 2001–2025: 1897 mm (range 1743–2015); monthly peak 8.3 mm/day in May, low 3.3 mm/day in Aug. Rain is 95 % June–Sept.
- FastAPI app with `/api/health`, `/api/meta/data`, `/api/weather/{daily,climatology,annual}`; 3 tests pass.
