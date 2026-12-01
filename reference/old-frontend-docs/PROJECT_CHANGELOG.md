# Irriguard Project Changelog

## Current Status

Mid-semester frontend prototype complete and tested on simulated data. No backend, real-data integration or trained models yet.

## Latest Changes

### 2026-10-04
- **Change:** Created the Irriguard frontend from scratch (no prior repository existed): Vite + React 19 + TypeScript, Tailwind CSS v4, Recharts, React Leaflet, React Router.
- **Change:** Application shell (sidebar, top bar with Ukai study area, demo-environment badge, IST clock, notices), 10 screens: Overview, Reservoir Intelligence, Demand Intelligence, Release Planning, Scenario Simulator, Analytics, Project Status, Data Sources, System Status, Settings.
- **Change:** Centralised, typed, seeded demo dataset in `src/data/demo` and a service layer in `src/services` returning provenance-tagged envelopes.
- **Change:** Interactive Ukai map: six prototype zone polygons, stress / ET / soil-moisture / rainfall choropleths, overlays, disabled planned layers (NDVI, official boundary), legend, hover tooltip, zone drawer, reservoir marker popup, linked highlighting with the zone ranking.
- **Change:** Prototype rule engine with computed recommendation drivers (two-ordering substitution attribution), rule-chain trace, 7-day schedule and what-if simulator.
- **Change:** Dark and light (projector) themes, reduced-motion setting, compact sidebar, mobile navigation drawer.
- **Reason:** Mid-semester presentation on 2026-10-05 needs a polished, honest, working prototype that explains the future system.
- **Files affected:** whole project (see README "Architecture"); key files `src/data/demo/*`, `src/services/*`, `src/components/**`, `src/pages/*`, `src/index.css`.
- **Testing performed:** `npm run typecheck` (pass), `npm run lint` (0 warnings, 0 errors), `npm run build` (pass), `npm run build:static` (pass). Headless Chromium (Playwright) loaded all 10 routes at 1440×900, 1366×768 and 390×844 with no console or page errors and no horizontal overflow; scripted checks of zone hover tooltip, zone click drawer, reservoir popup, layer switching, scenario preset + Run (loading state, result, stale-input badge, run log), time-range and forecast-horizon toggles, theme switch and mobile navigation. Basemap tiles could not be fetched from the test sandbox, so the offline fallback was exercised instead.

## Frontend
- 2026-10-04: Initial prototype (above). Design tokens in `src/index.css`; chart colours mirrored in `components/charts/chartTheme.ts`. No dual-axis charts; storage vs demand is shown as an index.

## Data
- 2026-10-04: Simulated dataset v0.1.0 (seed 20261004). Reservoir series satisfies inflow − release − evaporation = Δstorage daily. Zone demand from `NIR = max(0, ETc − 0.8·P) × f(SM)`, `Demand = NIR × 10 × A_irr ÷ 0.65`.

## Backend
- Not started. Integration point: `VITE_API_BASE_URL` + `api()` in `src/services/client.ts`.

## ML / AI
- None implemented. The release recommendation is a hand-written prototype rule set; the forecast is a recession extrapolation. Both are labelled as prototypes in the UI.

## Known Limitations
- All values simulated; map zones are not official boundaries; capacity / FRL / canal capacity are demo references; basemap needs internet; no Git remote yet.

## Decisions
- 2026-10-04: Flows in m³/s and volumes in MCM (standard for Indian reservoir reporting) instead of the m³/day magnitudes in the original brief, which are far below a reservoir of Ukai's size and would not survive examiner scrutiny.
- 2026-10-04: Demand is computed from the water-balance formula rather than typed in, so map, KPIs, ranking and recommendation always agree.
- 2026-10-04: The headline recommendation is the 7-day planning average; the schedule's daily values average to it.
- 2026-10-04: Drivers are measured against a stated "normal-season reference" condition; inputs that are not limiting show 0 rather than an invented effect.
- 2026-10-04: Light theme added for projector use.

## Next Steps
1. Put the project in a GitHub repository.
2. Replace the simulated reservoir series with CWC / India-WRIS history behind `reservoirService`.
3. Evaluate India-WRIS ET and soil-moisture products; then IMD rainfall.
4. Start the FastAPI service using the existing TypeScript types as the API contract.
