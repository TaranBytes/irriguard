# Irriguard · Mid-semester demo guide

About 8–10 minutes. Settings → **Light** theme reads better on most projectors; set browser zoom to 100% (90% on a 1366×768 laptop).

## Before you present
1. `npm install` once, then `npm run dev` (or `npm run build && npm run preview` for the production build).
2. Open http://localhost:5173 and click through every page once so fonts and map tiles are cached.
3. If the venue has no internet the map shows "Basemap unavailable offline"; zones, tooltips and the drawer still work.

## Flow

1. **Overview (1.5 min)**
   - Read the hero: *Reservoir-to-Field Intelligence · Ukai Reservoir, Gujarat*.
   - Point at **DEMO ENVIRONMENT** in the header: "every value is simulated and labelled; nothing here is a Ukai measurement."
   - KPI row: storage 72.1%, inflow, estimated demand (MCM/day), prototype release, water stress.
   - Scroll to the **pipeline**: this is the research architecture and what state each stage is in.

2. **Map (1.5 min)** (Overview or Demand Intelligence)
   - Hover **Zone C**: tooltip with high stress and demand.
   - Click it: the drawer shows area, ET, rainfall, soil moisture, net requirement, demand, trend.
   - Click the **Ukai Dam** marker: storage, inflow, release, status (demo data).
   - Open **Layers**: switch to Soil moisture / ET; show NDVI and the official boundary are locked "coming in data integration phase".
   - Say clearly: zones are prototype geometry, not official command-area boundaries.

3. **Reservoir Intelligence (1 min)**
   - Toggle 30 D / 90 D / 1 Y; monsoon refill is visible on 1 Y.
   - Forecast card: "development phase; this is an extrapolation, not a model. Prophet / ARIMA comes next."

4. **Demand Intelligence (1 min)**
   - Hover the ranked bars: the map highlights the same zone.
   - Show the **Estimation method** card: the water-balance formula and assumptions.

5. **Release Planning (1.5 min)**
   - Recommended release ≈ 108 m³/s (7-day average), marked *Prototype recommendation*.
   - **Drivers**: crop demand pushes up, expected rainfall pulls down; storage and inflow show 0 because they are not limiting today.
   - **How the prototype decides**: gross demand → rainfall offset → storage check → capacity check.
   - **7-day schedule**: release drops on the rainy mid-week days (Reduced).

6. **Scenario Simulator (1.5 min)**
   - Click **Dry spell**, then **Run scenario**: release rises (~+56 m³/s, +52%) and the attribution explains why.
   - Click **Low storage**, run again: the conservation rule cuts the release.
   - "This is a demo rule-based simulation, not the final optimisation engine."

7. **Analytics → Research evaluation (30 s)**: the three-way comparison the final paper will report; results are pending real data.

8. **Data Sources and Project Status (1 min)**: provenance policy, source statuses, roadmap.

## Likely questions
- *Is this real Ukai data?* No. Every value is simulated and labelled. The architecture is built so verified CWC / India-WRIS data replaces it behind the same services.
- *Is there AI?* Not yet. Only forecasting will be a trained model; demand is a physical water balance; release will be constrained optimisation.
- *Why m³/s and MCM?* They are the units Indian reservoir bulletins use, and they keep magnitudes realistic for a reservoir of Ukai's size.
