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
- [x] Forecast: ARIMA ET0 model trained 2001–2019, backtested on 2021–2025
- [x] Satellite crop factor from MODIS NDVI per zone
- [x] Release optimiser: PuLP LP over a 10-day receding horizon, canal capacity, storage floor, carry-over hedging, equity term (`models/optimise.py`)
- [x] API: `/api/decision`, `/api/demand/{series,zones}`, `/api/reservoir/series`, `/api/meta/dates`
- [x] Overview wired to the model with a replay-date picker

**Day 4–5: all screens, evaluation, demo prep**
- [x] All screens in the new UI wired to the API, animated
- [x] Baseline comparison: fixed schedule vs optimiser (season replay 2022–23)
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
- Canal capacities are design figures (left 120.6, right 70.2 m³/s); real current capacity may be higher after modernisation (2024 news: right ~99, left ~109). No official release schedule exists, so the fixed baseline is synthetic. India-WRIS has no inflow/outflow for Ukai, so inflow comes from the calibrated rain-runoff model.
- Verified storage ends 8 May 2025 (India-WRIS daily to 12 Dec 2023, then CWC weekly); later dates are simulated from the last reading.
- NASA POWER weather ends 29 Jun 2026; later days and Today mode use Open-Meteo, which must be refreshed. Satellite NDVI ends Nov 2026, so current dates use the crop calendar.

## Waiting on Sahib

- Feedback on the refresh (`media/refresh-v6.webm`).
- Demo guide.
- Disk space: the Mac is about 97 % full.

## Log

### 2026-12-05, canal rotation baseline and field water storage (Release page default)
- New default baseline "Canal rotation": both canals at design capacity 13 days on, 8 days off (21-day cycle like Maharashtra rabi rotations, Gorantiwar & Thokal 2012), season volume ~2,572 MCM, close to an average year's demand. Switch: Canal rotation / Planned steady flow / Full design allocation.
- Accounting change for ALL comparisons: fields now hold up to 60 mm of irrigation water (FAO-56 readily available water, p = 0.5 of 120 mm) for later days, for both policies. Without it a rotation is unfairly judged (on-day water counted as waste, off days as shortfall: 59.8 % demand met).
- Effect on Irriguard: its one-day lags are absorbed by field storage, so 2022-23 demand met rises 91.8 -> 99.1 %, days with a zone below 70 % 14 -> 0, waste 192 -> 0 MCM. Release unchanged (2,206 MCM). With only 15 mm storage it is still 98.7 %.
- 2022-23 vs rotation: 2,206 vs 2,572 MCM, 99.1 vs 86.5 %, 0 vs 25 days below 70 %, waste 0 vs 605. 2024-25: 97.6 vs 89.6 %. 2019-20 wet: 93.4 vs 79.4 %. 2018-19 dry: 71.0 vs 63.0 %; rotation reaches dead storage 27 Apr, Irriguard 11 May.
- vs full allocation the fixed schedule now meets 100 % (Irriguard 99.1 %) with 3,976 MCM. Planned steady flow: 87.4 %. Earlier no-storage numbers in the entries below are superseded.
- `season.run(rotation=, soil_buffer=)`, `experiments.py rotation`, `/api/evaluation?baseline=rotation`; 17 tests pass.

### 2026-12-05, fairer baseline: planned seasonal schedule (now the default on the Release page)
- The full-design-allocation baseline (canals at capacity all season) is an upper bound and was easy to criticise. New default baseline: one constant flow set at season start, sized so the season volume equals the average Oct-Jun crop demand of 2009-2021 (2,482 MCM, 62 % of design capacity). This mirrors supply-based rotational schedules (warabandi, seasonal canal programmes). Switch "Compare with" on the page; full allocation kept as the upper bound.
- Results (Irriguard vs planned): 2022-23 2,206 vs 2,482 MCM, demand met 91.8 vs 77.2 %, days with a zone below 70 % 14 vs 78. 2024-25 90.3 vs 76.5 %. 2019-20 wet 88.2 vs 71.9 %. 2018-19 dry 68.1 vs 60.4 %; planned schedule reaches dead storage 29 Apr, Irriguard 11 May. Irriguard wins every row in every season.
- Real-operation check (verified storage on 15 Jun): 2022-23 real 2,018 MCM usable vs Irriguard 2,376; 2018-19 real 230 vs Irriguard 0; 2019-20 real 2,830 vs Irriguard 2,616. Real operation probably irrigated less than the modelled demand; not shown on the page.
- `experiments.py planned`, `/api/evaluation?baseline=planned`, `eval_*_planned.json/csv`; 16 tests pass.

### 2026-12-04, references and real-data search
- Added `docs/REFERENCES.md` (prior Ukai studies, method references, irrigated-area figures).
- No canal release or delivery records found. The 30,000-44,000 ha irrigated-area figure probably does not include Kakrapar canals (reported 265,259 ha in 2024), so the model's ~168,000 ha is neither confirmed nor refuted.

### 2026-12-04, irrigated-area check (2022-23, run on request, not yet on the site)
- Why: the model assumes ~168,000 ha irrigated; a Gujarat department page reports 30,000-44,000 ha a year in 2008-13 (coverage of that figure unconfirmed).
- `season.run(..., area_scale=, fixed_scale=)` added. "Sized" baseline = fixed schedule shrunk in the same proportion as the area.
- Water saved vs sized baseline: 168k ha 44.5 %, 100k 41.6 %, 44k 36.8 %, 30k 28.2 %. Demand met Irriguard / sized fixed: 91.8/95.5, 94.6/95.5, 95.3/95.5, 96.2/95.5 %. Days with a zone below 70 %: 14/3, 13/3, 11/3, 5/3.
- Against the unshrunk full-allocation schedule the saving rises to 65-87 %, but that comparison is unfair at small areas and should not be quoted.
- Usable water left on 15 Jun at 44k ha: 3,856 vs 3,558 MCM (gap much smaller than at 168k: 2,376 vs 986).

### 2026-12-04, season replay made convincing (Release page)
- Head-to-head table replaces the four cards: Irriguard vs fixed schedule (synthetic), with a green tick or red cross per row. Rows: water released, demand met, released water used by crops, usable water left on 15 Jun, water wasted, days with any zone below 70 %, and (dry year) days at dead storage. The fixed schedule's wins (demand met, days below 70 %) are shown plainly.
- Trade-off line: 2022–23 Irriguard gives up 3.7 points of demand met (91.8 vs 95.5 %) to release 45 % less water (1,770 MCM) and keeps 1,390 MCM more usable on 15 Jun.
- Weak spot explained: 14 days with a zone below 70 % (fixed: 3). Day 1 of each plan uses yesterday's measured demand, so a jump in demand lags one day; 10 of 12 shortfalls last a single day.
- New seasons in the switch, picked from verified 15 Oct storage 2009–2024: **2018–19 dry** (lowest October storage, 41 % usable, weakest catchment monsoon) and **2019–20 wet** (full, wettest monsoon). Dry year: the fixed schedule runs the dam to dead storage on 6 Mar 2019 (102 days dry), Irriguard on 11 May (36 days); demand met 68.1 % vs 51.2 % with 16 % less water. Wet year: 47 % less water, 88.2 vs 90.8 % demand met.
- Dry-year assumption: with the calibrated 10 MCM/day of hydropower/other releases the real 2018–19 drawdown (2,548 MCM with ~451 MCM modelled inflow, i.e. ~12 MCM/day total outflow + evaporation) leaves no water for irrigation, so this replay assumes drought operation at 3 MCM/day. Labelled on the page.
- Forecast ablation (climatology / Irriguard's forecast / perfect weather): differences under 1 % (2022–23: 2,217 / 2,206 / 2,212 MCM). Honest finding shown on the page: the saving comes from following crop demand daily, not from weather prediction, in an almost rainless Oct–Jun.
- Efficiency sensitivity 0.35 / 0.45 / 0.60: saving 35 / 45 / 57 % (2022–23) and 12 / 16 / 24 % (dry year), always positive.
- Model fixes: the optimiser's dead-storage floor is now a very expensive slack (it was infeasible when evaporation alone pushed storage below dead level in a drought); the replay stops committed outflows at dead level. 2022–23 and 2024–25 results unchanged.
- New: `backend/app/evaluation/experiments.py` (writes `data/processed/eval_experiments.json` and the dry/wet season files), `/api/evaluation/experiments`, `frontend/src/components/SeasonVersus.tsx`, test (15 pass).

### 2026-12-04, Today mode weather on the Console
- Bug: `/api/weather/daily` read only the database (ET0 to 29 Jun, rain to 14 Sep 2026), so for today the Console showed ET0 as zero, a rain total ending 14 Sep and a chart that stopped there.
- Fix: after the last NASA POWER day the endpoint now serves the cached Open-Meteo observed days (no forecast days), with `et0_source` per row; the Console labels them as such with a Model badge.

### 2026-12-04, source labels and outdated text corrected
- Console rain card names the actual rain source (IMD, IMERG or both) instead of always IMERG.
- Storage labels mention CWC as well as India-WRIS; the 2024–25 evaluation now records CWC as its starting reading (numbers unchanged).
- Refreshed stale text in the README, data READMEs, manual steps, canal facts note, code comments and API source strings.

### 2026-12-04, pushed to GitHub
- Public repository: https://github.com/TaranBytes/irriguard.
- Before the first push, raw IMD `.grd` downloads (about 200 MB, committed and later removed) were stripped from history. Current files unchanged; commit IDs differ from the earlier local ones.

### 2026-12-03, Today mode (real recent weather + 10-day forecast)
- New `backend/app/pipeline/openmeteo.py` downloads Open-Meteo archive (ERA5, ~5 days behind) and forecast (past days + 16 forecast days) for the command point and 3 catchment points; writes `data/processed/live_weather.csv`, `live_meta.json`, `openmeteo_calibration.json`; raw JSON in `data/raw/openmeteo/`.
- Calibration vs our own series 2020-2025: ET0 monthly ratios applied (daily r 0.919, MAE 0.48 mm); IMERG scaled to IMD level (command x1.154, catchment x0.875). Forecast skill 2023-2025: rain MAE 3.65 mm vs 5.06 climatology (r 0.70); ET0 MAE 0.49 vs 0.76 mm.
- `services/live.py` + `decision.py`: weather extended past 29 Jun 2026; on the date == today the 10-day forecast comes from the numerical weather forecast, otherwise ARIMA + climatology. Response has `is_today`, `forecast_source`.
- API: `/api/meta/dates` now has `today`; `/api/live/status`; POST `/api/live/refresh`.
- UI: calendar "Today" jump, live strip with Refresh on the Console, "Weather outlook, next 10 days" on Release, forecast-skill cards on Data, Guide FAQ.
- Limits: storage after 8 May 2025 is simulated (no newer verified reading); Open-Meteo rain reads low vs IMD so rain-driven cuts are cautious; needs internet to refresh (cached files otherwise).
- Refresh: `backend/.venv/bin/python -m backend.app.pipeline.openmeteo`.

### 2026-12-03, new data after Dec 2023 (approved by Sahib: river flow, CWC bulletins)
- **CWC weekly bulletins** (`data/raw/cwc/`, script `data/scripts/fetch_cwc_ukai.py`): 99 bulletins 2023-06-01 → 2025-05-08 parsed (0 failed; 3 date formats handled, PDFs deleted after parsing). Overlap check on 28 weeks vs India-WRIS: level differs 0.007 m (sd 0.02); India-WRIS storage = CWC live + 689 MCM (sd 27), which independently confirms the 684 MCM dead storage. Loaded 71 new weekly rows (2023-12-21 → 2025-05-08) into `reservoir_daily` as verified; gross = CWC live + 684 (`backend/app/db/load_cwc.py`).
- Decisions use a verified reading within 2 days as is; a reading 3–10 days old is **anchored** (reading + modelled change since, badge "Model"); otherwise the simulation, which now **restarts from the last verified reading** (8 May 2025) instead of carrying 25 years of drift. Sanity checks: simulated storage is full on 29 Sep 2025 (news: 97.7 %), and 35 % usable on 29 Jun 2026 (third-party tracker: 39.5 % on 30 Jul 2026).
- **Second season replay, 2024–25** (start 15 Oct 2024 from the CWC-verified 7,299 MCM): Irriguard released 2,000 MCM vs 3,976 (−50 %), met 90.3 % of crop demand vs 93.8 %, 85 % of released water used by crops vs 44 %, 2,690 MCM usable left vs 1,153. Same pattern as 2022–23. Release page has a 2022–23 / 2024–25 switch.
- **River flow (GloFAS via Open-Meteo, `data/raw/glofas/`):** not adopted. Scaled by 0.4 it fits real storage no better than the rain-runoff model (RMSE 832 vs 816 MCM; r 0.92 vs 0.93). On two reported flood days it is nearer the news figures than our model but still half. Kept as reference.
- Still no verified Ukai storage after 8 May 2025 (CWC archive stops there); those dates are simulated from the last reading. reservoirs.earth was not used (figures inconsistent with official capacities).

### 2026-12-03, data availability audit after Dec 2023 (nothing downloaded yet)
- Confirmed: the India-WRIS Gujarat-agency file has no rows after 2023-12-12.
- CWC weekly "Live Storage Status of 161 Reservoirs" PDFs (cwc.gov.in/reservoirs-storage-bulletin): archive from 23 Apr 2015, newest listed 08 May 2025 (10 Apr 2025 missing). Ukai presence in the PDFs not yet verified. The CWC portal is reported as reachable only from Indian IPs.
- reservoirs.earth (CC BY 4.0 derived data, scraped from CWC): Ukai page says 174 weekly readings 8 Jun 2023 → 26 Nov 2026; only the last 12 readings are visible as text; no bulk download or API; its own capacity numbers (live 7,423 MCM, level 100.52 m, 64.5 %) look inconsistent with Gujarat NWRWS (6,730 live / 7,414 gross) and need checking before use.
- GloFAS river discharge via the free Open-Meteo flood API works for grid cells at Ukai (2,400–4,600 m³/s on 25–30 Sep 2025, daily 1984 → now, plus forecast). Modelled, not measured; needs validation against our inferred inflow and news snapshots.
- News snapshots for validation only: 19 Aug 2025 inflow 127,678 / outflow ~97,939 cusecs; 29 Sep 2025 inflow 206,999 / outflow ~170,976 cusecs, level 104.86 m, 97.67 % (DeshGujarat); 2 Sep 2024 discharge 1.4 lakh cusecs.
- Dead ends: Surat Municipal flood page (stale, 28 Sep 2022), SEOC daily dam reports (no public series found), PIB RSMS page (403), India-WRIS Gidhade/Sarangkheda discharge (portal timeout).

### 2026-12-03, operating rules ("feels like real operations")
- Trigger: on 9 May 2025, right after a rain event (IMD 37 mm, IMERG 49 mm on 5–8 May), the plan showed 0 m³/s: the model closed the canals instantly.
- Added three ASSUMED operating rules (labelled, not department rules; `OPS` in `models/reservoir.py`): (1) canals stay charged at 10 % of capacity (left 12, right 7 m³/s) during the irrigation season (15 Oct – 15 Jun); (2) gates change at most 20 % of capacity per day (left 24, right 14 m³/s); (3) water kept flowing beyond need is counted as waste (drains and tail ponds).
- Implemented in the LP (`models/optimise.py`): soft minimum-flow constraint, up-ramp limit (hard), down-ramp limit (soft so the dead-storage floor still wins), waste variable. Yesterday's release comes from the season replay, or in the live replay from `approx_prev_release`: a 21-day controller that follows each canal's need but obeys the same ramp and minimum-flow rules, so releases taper after rain.
- Result: 9 May 2025 left bank tapers 48 → 24 m³/s, then 12 on 10 May (minimum flow), then ramps back up from 12 May. API: `/api/decision?ops=false` shows the old behaviour; the response has an `operations` block. New binding chips: "ramping up", "tapering", "kept charged at minimum flow".
- Season replay 2022–23 rerun with the rules: Irriguard released 2,206 MCM vs 3,976 (−44 %); met 91.8 % of crop demand vs 95.5 %; 91 % of released water used by crops vs 53 %; 2,376 MCM usable water left vs 986. Waste 192 MCM (vs 1,881). 13 tests pass.

### 2026-12-03, canal capacities and dead storage fixed (sourced figures)
- Source: `docs/UKAI_CANAL_FACTS.md` (research thread; Gujarat NWRWS Dept Ukai page, IOSR-JMCE 2014, IJIRST 2015, SCET 2017).
- **Canals:** three main canals grouped as two banks. Left bank 120.6 m³/s = Ukai Left Bank Main 35.0 + Kakrapar Left Bank Main 85.6; right bank 70.2 m³/s = Kakrapar Right Bank Main. Total 190.8. (A 2024 news report puts KRBMC ~99 and KLBMC ~109 m³/s; unofficial, not used.) Earlier estimate 144 right / 96 left was backwards and is gone. Shared constants: `backend/app/models/reservoir.py` and `frontend/src/lib/canals.ts`.
- **Zones to canals:** department gross command is 368,410 ha left vs 100,220 ha right (21 % right). Right bank = zone C only (19 % of zone area); A, B, D, E, F are left bank.
- **Dead storage:** 7,414 MCM is gross; 684 MCM below 82.30 m is dead, so usable storage is 6,730 MCM. The optimiser and the season replay now never draw below 684 MCM (was 5 % of 7,414 = 371 MCM). The app's "% full" is now % of usable storage = (S − 684) / 6,730; MCM shown are usable. Level curve and calibration remain on gross storage (India-WRIS convention); inflow-model fit unchanged (r 0.93, RMSE 816 MCM).
- **Baseline:** the synthetic fixed schedule is now described as the "full design allocation": 189 m³/s split by capacity (left 119, right 69), about 99 % of design capacity every day, closed in the monsoon. Previously it split 113/76 and pushed 113 m³/s into a 70 m³/s canal.
- **Season replay 2022–23 rerun:** Irriguard released 2,092 MCM vs 3,976 (−47 %); met 90.5 % of crop demand vs 95.5 %; 95 % of released water used by crops vs 53 %; 2,441 MCM of usable water left on 15 Jun vs 986. 17 days with a zone below 70 % (fixed schedule: 3).
- **Map:** zones now fall short in peak season (13 May 2023: left bank at its 121 m³/s limit, five zones at 70 %, zone C 100 %). Default demo day is now **13 May 2023**; 15 Apr 2023 stays as the "Easy day" jump. Tests: 11 pass (capacity, dead-storage and baseline checks added).
- The Release page, Console, Reservoir, Data, Guide and Story text were updated for the three canals and usable storage.

### 2026-12-03, why the map was always green
- Cause: three things stacked. (1) I replaced the demo canal capacities (110/70 m³/s) with an estimate sized to peak demand (96/144 = 240 m³/s) before real figures were found, so supply could almost never fall short (since replaced by the sourced 120.6/70.2). (2) The default replay day has high storage (58 %), so the optimiser has nothing to hold back. (3) Within a canal the optimiser shares water equally (an equity term), so zones on one canal always show the same percentage. Across the 2022–23 season only 2 of 35 sampled weeks had any zone below 100 %. The model is not broken, but a single "supplied %" colour answers one question that is almost always "yes".
- Fix: map now has a **Water need / Supplied** switch (default Water need: net irrigation need in mm/day, pale to deep blue, varies by zone and date, 0 in wet weeks). The headline says how close the canals are to capacity, and when everything is supplied the map says so and links to Scenarios to stress-test it (Canal repairs at 60 % gives zones from 54 % to 100 %).
- Hosting note: the project folder is inside iCloud-synced Desktop; with ~3 GB free macOS evicted source files and reads timed out, crashing the API once. Rehydrated; recommend moving the project out of Desktop.

### 2026-12-02 (evening, IST), Kerny-inspired refresh + Guide
- Sahib asked for less same-looking pages, a plain-language page, a calendar, better Data visuals and animation fixes; reference kerny.io.
- Timing audit (frames at 150/450/900/1800 ms): fixed the blank flash between pages (quick crossfade instead of wait-then-enter), numbers rolling from "00.0" before data (placeholder until data, then one roll), and empty chart axes before data (skeleton cards). Calendar popover was trapped under cards by a z-index rule; fixed.
- Global: DM Sans, indigo-blue accent, grainy gradient surfaces (blue, dusk, night, aurora), centred pill navbar that turns dark on dark pages.
- Distinct layouts: Story gains a Kerny-style "No fixed schedules / No numbers without context / No black box" trio, a dark workspace section with big gradient panels linking each screen, and a Guide band. Reservoir is a dark, immersive page. Crop demand uses split showcase panels (light then dark). Release plan adds three gradient step cards and a full gradient band for the season result. Scenarios presets are gradient tiles. Data replaces the coverage bars with a "trust ladder" (Measured → Published → Modelled → Stand-in) of dataset cards.
- New **Guide** page `/guide`: the lake/canals/fields, four steps in everyday words, a live converter (m³/s → litres/second, million litres/day, MCM/day, Olympic pools), 14 unit cards (MCM, BCM, MCM/day, m³/s, mm, mm/day, ET, Kc, NDVI, % full, FRL, MDDL, ha/km², % met) with comparisons, the four labels, and an FAQ carousel.
- **Calendar** date picker on every replay control: month grid, month/year selects, five quick jumps, dots on days with a real India-WRIS storage reading. Recording `media/refresh-v6.webm`.

### 2026-12-02 (afternoon, IST), all screens built
- Studied Awwwards UI-design picks; took the "water column with labelled dashed levels" hero idea and huge numerals, inside the existing identity.
- **Reservoir** `/reservoir`: full-width water-column chart of 3,707 verified days with FRL and MDDL lines and a hover readout; capacity/FRL/MDDL/June-low tiles; inflow model vs real storage; level–storage scatter with fitted curve; monthly cycle; inferred outflow.
- **Crop demand** `/demand`: satellite vs calendar Kc (dry season shaded) with the 22 % finding and live release comparison; NDVI per zone with zone switcher; season demand; zone cards (Kc source badge, soil water).
- **Release plan** `/release`: 10-day stacked canal plan vs demand and storage; day-1 card with reasons and binding constraints; season replay headline (−45 % water) with KPI tiles, cumulative release and daily release vs need.
- **Scenarios** `/scenarios`: five sliders (storage, demand, canal capacity, inflow, carry-over value) and presets (Dry year, Heatwave, Canal repairs, Save for summer); live re-solve with rolling numbers, delta vs real conditions, binding chips, zone bars.
- **Data** `/data`: coverage timeline of every dataset coloured by provenance; forecast skill by lead; key fit numbers; method in four lines.
- Fixed NaN JSON on `/api/reservoir/observed`; added an endpoint smoke test (9 tests pass). Recording `media/screens-v5.webm`.

### 2026-12-02 (afternoon, IST), trained forecast
- `models/forecast.py`: ARIMA(2,0,1) on daily ET0 anomalies from a smoothed climatology, **trained 2001–2019**, **validated on held-out 2021–2025** (365 forecast origins, 1–10 day leads). MAE over 10 days: ARIMA 0.677 mm, previous persistence–climatology blend 0.683, climatology 0.750 → 9.7 % skill over climatology. Strongest at short lead: day 1 MAE 0.465 vs 0.606 (blend), 23 % better. Saved model `data/processed/models/et0_arima.pkl`; the optimiser now uses it. Endpoint `/api/forecast/backtest`.
- New endpoint `/api/demand/kc-compare` (monthly NDVI vs calendar Kc).
- Note for the viva: IMD rain is used to **calibrate** the inflow model (3 parameters, grid search), not to train an ML model. The trained model is the ET0 forecaster.

### 2026-12-02 (afternoon, IST), IMD rainfall
- IMD gridded rain 2000–2025 downloaded on the laptop (`data/raw/imd/`, README there). IMERG under-reads the command area by 13 % and over-reads the catchment by 14 % against IMD; monthly r 0.98–0.99.
- Pipeline now uses IMD as primary rain (IMERG after 2025; `rain_source` column kept). Inflow model recalibrated: c = 0.15, k = 0.95, other releases 10 MCM/day → storage RMSE 782 MCM (10.5 % of capacity), r = 0.93.
- Season replay 2022–23 rerun: Irriguard 2,180 MCM released vs 3,976 (−45 %), 93.6 % of demand met vs 97.7 %, 94 % of released water used by crops vs 54 %, end storage 3,039 vs 1,670 MCM.
- India-WRIS river discharge (CWC Gidhade and Sarangkheda, Telemetry) found but the portal's Download button stays disabled; its server times out. Parked; retry later.

### 2026-12-02 (afternoon, IST), limits, baseline and first evaluation
- MDDL 82.30 m confirmed (SANDRP 2006 Ukai flood report). No published canal design discharge found; capacities now ESTIMATED from the annual allocation (Kakrapar LBC+RBC 2.62 Maft + Ukai LBMC 0.59 Maft = 3,960 MCM, SCET Ukai visit report) over the 243-day season at ~80 % use → 240 m³/s, split by command area (RBC 2,275 km² → 144, LBC 1,522 km² → 96).
- `models/baseline.py`: (1) **inferred** total Ukai outflow = modelled inflow − verified storage change − evaporation (median Feb–May 245–290 m³/s, Aug–Sep ~800); (2) **synthetic** fixed canal schedule, constant 189 m³/s (RBC 113, LBC 76) from 15 Oct to 15 Jun, sized to the annual allocation. Neither is department data; both are labelled.
- Plan day 1 now uses yesterday's modelled demand (no peeking at the decision day's weather).
- `evaluation/season.py` replays 15 Oct 2022 → 15 Jun 2023 from verified storage (7,434 MCM). Irriguard released 2,144 MCM vs 3,968 for the fixed schedule (−46 %), met 91.9 % of crop demand vs 97.4 %, delivered 92.6 % of released water to crops vs 53.1 %, and ended the season with 1,676 MCM in store vs 371 (fixed schedule ran to the floor). Irriguard's shortfalls come from day-to-day demand forecast error (19 days with a zone below 70 %). Endpoint `/api/evaluation`. 8 tests pass.

### 2026-12-02 (afternoon, IST), satellite NDVI
- AppEEARS NDVI downloaded (5 CSVs) into `data/raw/appeears/` (README there). 6 zones × 274 composites, Dec 2014 → Nov 2026.
- `backend/app/pipeline/ndvi.py`: QC (≥ 50 % usable pixels), Kc = 1.457·NDVI − 0.1725 (Kamble et al. 2013), daily interpolation; loaded to Postgres `ndvi_zone_daily` (26,016 rows). New endpoint `/api/ndvi/zones`.
- Demand model now uses the satellite Kc wherever a usable composite exists (Oct–May almost always) and the FAO-56 calendar only for cloudy monsoon gaps. Forecast holds today's NDVI Kc, nudged by the calendar trend.
- Finding: the assumed calendar overstates dry-season crop water use. Mar–May mean Kc 0.45–0.50 from NDVI vs 0.63–0.67 from the calendar. On 15 Apr 2023 demand drops from 17.1 to 13.5 MCM/day; the release falls from 165 to 146 m³/s and 93 % of demand is met instead of 83 %.
- Console has a "Satellite NDVI / Crop calendar" switch so this comparison can be shown live in the demo. Tooltips name the Kc source.

### 2026-12-03 (early morning, IST), real Ukai data
- India-WRIS download done (form filled by Claude in the browser pane, personal purpose form by Sahib). File in `data/raw/india_wris/`, details in its README. 3,707 verified days of Ukai level and live storage, 2009-01-02 → 2023-12-12. Loaded into `reservoir_daily` (provenance verified).
- Verified constants replace demo ones: live capacity 7,414 MCM (was 6,600 demo), FRL 105.156 m. Level–storage cubic fitted on observations (RMSE 0.15 m).
- Reservoir model calibrated by grid search on observed storage: runoff c = 0.20, recession k = 0.96, other (hydropower/non-irrigation) releases 20 MCM/day → RMSE 1,113 MCM (15 % of capacity), r = 0.89. Observed seasonal cycle: ~85 % full in Oct–Nov, ~30 % in June.
- Decisions now start from the **verified** storage when India-WRIS has a reading within 2 days; otherwise the calibrated model (labelled simulated). Default demo date moved to **15 Apr 2023** (verified storage 58 %, release 165 m³/s, 83 % of demand met, right bank canal at capacity). 7 tests pass.

### 2026-12-03 (early morning, IST), data access
- India-WRIS needs no account for reservoir data. Path: Water Data → Reservoir viewer → Data / Report Download (CWC, Level & Storage Timeseries, Gujarat, Ukai, Daily; data 1991–2026). The time-series download page has no reservoir dataset. The viewer's dropdowns only fill once its map loads, so it can't be scripted headless; Sahib downloads, or Claude drives the visible browser pane.
- Loader ready: `backend/app/db/load_wris.py` (matches columns by keyword, converts BCM → MCM, tags rows verified).
- AppEEARS rejected the first upload; wrote a strict copy `data/geo/appeears_zones.json` (ASCII, closed rings, one property). The second upload of the zones file was accepted.
- AppEEARS request `irriguard_ndvi_zones` submitted on Sahib's account: 6 zones, 01-01-2015 → 30-11-2026, MOD13Q1.061 `_250m_16_days_NDVI` + `_250m_16_days_pixel_reliability`, GeoTIFF, Geographic. NASA emails when ready; then download the `-Statistics.csv` files to `data/raw/appeears/`.

### 2026-12-03 (night, IST), polish pass (Sahib: no redesign, make it premium)
- Hero ribbon: glass blades with environment reflections, fog for depth, slow twist, parallax, blades near the cursor lean/lift/brighten; forms on load in ~1.1 s. Lazy-loaded chunk, paused off-screen, 90 blades and no cursor effects on phones/weak devices, static under reduced motion.
- Entrance sequence (~1.3 s): navbar, "Every drop," then "right on time." rise from masks, ribbon forms, paragraph/CTA/scroll cue last.
- Hero → analytics: hero is pinned while the ribbon straightens into an upright bar row shaped like the real monthly rainfall; month axis and caption fade in; the analytics card follows with bars rising, the ET line drawing itself and count-up figures (mean rain/yr, % in Jun–Sep, ET/yr from the API).
- Map: hover raises and brightens a zone with a glow outline and dims the rest; polished tooltip; click selects (persists), flies to the zone and switches the KPI row to that zone; zone rows and map are linked both ways.
- Water flow: particles on each canal move at a speed and intensity set by that canal's recommended release; river speed follows total release.
- Numbers: odometer-style rolling digits (headline release, canals, storage, KPIs, zone %), synced with a "Recalculating" pill and 900 ms map transitions when the date changes.
- Depth: primary cards (canal releases, storage, analytics) raised with layered shadows; secondary cards flat with 2 px hover lift; Honest-by-design cards tilt ≤2.5° and lift 3 px.
- Micro-interactions: pressed states, navbar hover pill, live status dots; group scroll reveals with stagger; soft cursor-following light on selected sections (desktop only); Lenis smooth scroll on desktop (native on touch, map excluded).
- Theme switch: ~750 ms; spreads as a circle from the toggle where view transitions are supported, otherwise every colour eases. Restrained telemetry glow on key live numbers in dark mode.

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
