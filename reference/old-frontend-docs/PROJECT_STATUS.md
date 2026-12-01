# Irriguard Project Status

_Last updated: 2026-10-04_

## Current Milestone

**Mid-semester presentation (2026-10-05): working, polished frontend prototype on simulated data.**
The prototype demonstrates the architecture, the Ukai study area, reservoir analytics, a preliminary demand framework, an interactive map, an explainable prototype release recommendation and a what-if simulator.

## Completed

- ✓ System architecture (reservoir → command area → demand + rainfall → forecasting → optimisation → UI)
- ✓ Study-area selection: Ukai Reservoir, Gujarat
- ✓ Reservoir data acquisition concept (CWC / India-WRIS)
- ✓ Data preprocessing concept (units, daily alignment, provenance flag)
- ✓ Storage / inflow analytics (on simulated, mass-balance-consistent series)
- ✓ Demand-estimation framework (simplified water balance)
- ✓ Frontend prototype: 10 screens, typed demo data, service layer
- ✓ Interactive map with prototype zones, layers, legend, zone drawer, reservoir marker
- ✓ Prototype scenario simulator with change attribution

## In Progress

- ◐ India-WRIS ET
- ◐ India-WRIS soil moisture
- ◐ Reservoir forecasting (Prophet / ARIMA)
- ◐ Demand estimation on real inputs
- ◐ Constrained optimisation (scipy / PuLP)

## Planned

- ○ Sentinel-2 / NDVI (Google Earth Engine; MODIS fallback)
- ○ FastAPI backend
- ○ PostgreSQL / PostGIS
- ○ Real-data validation
- ○ Baseline comparison (fixed schedule; demand + optimisation with naive forecast)
- ○ Research evaluation and paper

## Current Architecture

- **Frontend:** React 19 + TypeScript + Vite 8, Tailwind CSS v4, Recharts, React Leaflet, React Router. Dark and light (projector) themes.
- **Data access:** `src/services/*` return `DataEnvelope<T>` (`data`, `provenance`, `source`, `generatedAt`). `useService()` handles loading and error states. Components never import demo data directly.
- **Demo data:** `src/data/demo/*`, seeded and deterministic. Reservoir series obey a daily mass balance; zone demand follows the documented water-balance formula; the recommendation comes from `prototypeRules.ts`.
- **Backend / models:** not built yet. `VITE_API_BASE_URL` and `api()` in `src/services/client.ts` are the integration point.

## Current Data Sources

| Source | Use | Status |
|---|---|---|
| Irriguard demo dataset v0.1.0 | All values in the UI | **Active (simulated)** |
| CWC | Storage, level, inflow | Data acquisition phase |
| India-WRIS | ET, soil moisture, reservoir info, GIS | Integration in progress |
| IMD | Rainfall / forecast | Planned |
| Sentinel-2 / Google Earth Engine | NDVI | Planned |

## Known Limitations

- Every measurement-like value is simulated and labelled as such.
- Map zones are prototype geometry, not official boundaries.
- Capacity (6,600 MCM live), FRL (105.2 m), MDDL and canal capacity (180 m³/s) are demo reference values, not verified.
- Recommendation = hand-written rules; forecast = recession extrapolation. Neither is a trained model or an optimiser.
- Basemap tiles require internet access.
- Not in a Git remote yet: no GitHub account was linked to the project, so the code is delivered as a zip.

## Next Immediate Task

1. Push the code to a GitHub repository so future work is versioned and reviewable.
2. Download the CWC / India-WRIS Ukai storage and inflow history and replace `reservoirSeries` behind `reservoirService` (provenance → `verified`).
3. Confirm which India-WRIS ET and soil-moisture products are downloadable for the command area.
