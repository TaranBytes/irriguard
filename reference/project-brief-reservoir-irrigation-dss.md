# Project Brief: Reservoir-to-Field Irrigation Release Decision Support System (DSS)

**Purpose of this document:** This is a complete handoff brief for a BTech major project (10-month timeline), written so a new conversation/assistant has full context without needing to re-derive anything. The student is new to Python-level AI/ML, fullstack development, and has explicitly **no prior experience with satellite remote sensing, Sentinel data, or Google Earth Engine**. The student wants to both learn these concepts hands-on and have a working implementation, with the assistant actively building the project (not just advising) across many future sessions — but building has **not started yet** as of this document; this is a planning/scoping brief only.

---

## 1. How this idea was arrived at (context for continuity)

The student went through several earlier project explorations before settling here, each considered and explicitly moved on from for stated reasons — this history matters for context if the student references earlier ideas:

1. **Groundwater depletion → crop-switch advisor** (original idea) — rejected as too generic/saturated; nearly identical projects exist widely using the same public Kaggle "Crop_recommendation" dataset and basic classifiers.
2. **Satellite-based verification of water-saving irrigation practices + subsidy fraud detection** (SAR/Sentinel-1-based, extending a real 2025 arXiv paper on Punjab rice farming, arXiv:2507.08605) — a strong, well-developed idea with real research grounding, expanded into a full 10-month two-phase plan (generalization study across districts + causal policy evaluation + fraud detection). Ultimately set aside primarily because it required real ground-truth plot-level labels for new regions that are very unlikely to be accessible to a student, plus real subsidy claim records that are not publicly available (would have required simulated data, weakening the fraud-detection claim), and it assumed comfort with Sentinel-1 SAR analysis the student does not have.
3. **Blockchain-based blue carbon registry and MRV system** — explored in detail (explained blockchain/Solidity/smart contracts/IPFS fundamentals from scratch) but not pursued further in latest direction.
4. **Various SIH (Smart India Hackathon) 2025 problem statements** reviewed across health, ocean data, biodiversity, land rights, and governance domains — informative for calibrating "what counts as novel" but none directly adopted.
5. **Drought early-warning system** (Sentinel-2 + ground truth built from public government drought declarations, based on a Sept 2025 published paper) — presented as a strong alternative but not selected.
6. **Land-use change monitoring (IndiaSat dataset)** and **crop type mapping (AgriFieldNet dataset)** — presented as feasible public-data-backed alternatives but not selected.
7. **This project (Reservoir-to-Field Irrigation DSS)** — selected after the student clarified they specifically wanted to explore the **irrigation** sector further, and after explicitly stating no Earth Engine/Sentinel experience, which shaped the final scope toward the gentlest viable remote-sensing entry point plus strong reliance on already-processed public data (see Section 4).

## 2. The problem, explained plainly

A reservoir stores water upstream; canals distribute it to a "command area" — the stretch of farmland the reservoir is meant to irrigate. Release scheduling decisions (how much water to release, and when) are currently made by irrigation department officials, often via fixed schedules or conservative rules of thumb, rather than based on live data about what crops in the command area actually need at that moment.

**Quantified inefficiency (real, citable statistic):** India has approximately 68.4 million hectares of net irrigated area — the largest in the world — yet water use efficiency in irrigated agriculture is low: around 40% for surface/canal irrigation and 60% for groundwater irrigation. Even efficient canal systems that perform at 95–97.5% efficiency near the main canal drop to just 47–57% efficiency by the time water reaches the actual field. This reservoir-to-field efficiency gap is the project's core problem statement, and it is grounded in a real, citable figure rather than an assumed one.

**The project's core idea:** build a system that estimates real, current crop water demand across a command area using satellite-derived data, combines this with reservoir storage/inflow data and rainfall forecasts, and recommends an optimized release schedule — presented through a live dashboard for an irrigation-officer-style user, including a "what-if" scenario simulator.

## 3. What the system does, step by step

1. Reads current reservoir storage and inflow (is the reservoir filling or being drawn down; how much water is available to release).
2. Estimates actual crop water demand across the command area right now, using satellite-derived evapotranspiration and vegetation health data (not a fixed calendar-based assumption).
3. Factors in rainfall forecast (if rain is imminent, less release is needed now).
4. Runs an optimization to recommend a release schedule — how much water, to which parts of the command area, over the coming days/weeks — meeting demand without wasting stored water.
5. Presents this as a live dashboard, plus a scenario simulator (e.g., "what if monsoon is delayed by 2 weeks").

## 4. Satellite/remote-sensing data — exactly what it provides and why (student has zero prior background, so this is explained fully)

**Evapotranspiration (ET) — the core signal.** ET means how much water a plant is losing to the atmosphere through its leaves, plus how much evaporates from surrounding soil. It is a direct physical proxy for "how thirsty is this crop right now" — better than guessing from crop type and calendar date alone, since it reflects actual current weather conditions (a hot dry week vs. a cool humid one meaningfully changes real water need even for an identical crop at an identical growth stage).

- **NASA MODIS satellite (MOD16 product)** estimates ET globally, updated roughly every 8 days, free, by combining measured surface temperature, vegetation greenness, and weather data through a physical model. Output: an estimate of how much water (in mm) a given area of land lost over a period — directly usable as a demand signal.

**Sentinel-2 (optical satellite imagery) — secondary role: where are the crops, and how healthy are they.**
- Provides NDVI (Normalized Difference Vegetation Index), a simple formula using red and infrared light reflectance indicating vegetation density/health.
- Used to (a) confirm which parts of the command area are actually cropped vs. fallow this season, so demand isn't calculated for empty fields, and (b) cross-check — if NDVI shows a field turning stressed despite adequate rainfall, that signals irrigation may not be reaching that area.

**Combined use:** Sentinel-2 tells you *where and how healthy* the crops are; MODIS ET tells you *how much water they're actually using right now*. Together they produce a spatial map of water demand per hectare across the command area — the core input to the release-optimization logic.

**SMAP (Soil Moisture Active Passive satellite) — optional/supplementary.** Directly measures topsoil moisture, refining demand estimates further (a field with high existing soil moisture needs less additional water even if ET is high).

**Important simplification discovered during research (reduces the Earth Engine learning curve):** India-WRIS's own public portal already provides dashboards specifically for **evapotranspiration and soil moisture data** directly, alongside reservoir storage data — these are listed among its "dynamic modules" (updated daily/monthly). This means the project may be able to pull ET/soil moisture data **directly from India-WRIS rather than building a full custom Google Earth Engine pipeline** — simpler, more India-calibrated than a raw global MODIS pull, and a meaningful reduction in remote-sensing tooling the student needs to learn from scratch. This needs to be confirmed in practice (checking India-WRIS's actual download/API options) once building starts, but is a promising simplification path. Sentinel-2/NDVI work would likely still require Earth Engine, but this is described as one of the gentler entry points into Earth Engine (pulling a simple index), not complex time-series feature engineering like the earlier SAR-based idea would have required.

## 5. Confirmed public data sources (verified via research, not assumed)

- **CWC (Central Water Commission) Reservoir Level & Storage Bulletin** — publishes daily/weekly water level and storage capacity data for 123 important reservoirs across India, publicly, directly on their site.
- **AIKosh (India's official government AI/data platform, indiaai.gov.in)** — hosts a ready-to-use, structured, downloadable dataset: "Daily data of reservoir level of Central Water Commission (CWC)," showing water stored (in billion cubic meters) across reservoirs nationwide, explicitly built for water resource management, policy-making, and research use. This avoids needing to scrape a dashboard.
- **India-WRIS (indiawris.gov.in)** — confirmed to have "dynamic modules" (updated daily/monthly) covering: rainfall, reservoir level, river level and discharge, groundwater level, evapotranspiration, and soil moisture. Also has a "Water Resources Projects" module with GIS layers for dams, barrages/weirs/anicuts, canals, and **command area boundaries** — needed to define the geographic scope of demand estimation.
- **IMD (India Meteorological Department)** — rainfall data and forecasts, public.
- **NASA MODIS MOD16 ET product** and **Sentinel-2** — free, global, accessible via Google Earth Engine, as a fallback/supplement if India-WRIS's own ET/soil-moisture data proves insufficient for the project's needs.

## 6. Confirmed data gap / scope limitation (important — must be stated honestly in the report)

No evidence was found of publicly available **granular, real-time canal gate release records** (the actual moment-to-moment operational decisions irrigation departments make). All confirmed public data is at the **reservoir level** (storage, inflow) and **command-area level** (boundaries), not at the level of individual canal gate operations. 

**Scope implication:** the project recommends release volumes/timing at the reservoir/command-area level based on estimated aggregate demand — it does **not** validate against real granular gate-operation logs, since those aren't public. This must be stated explicitly and honestly in the report rather than implying access to operational-level data the project doesn't have.

## 7. System architecture

```
DATA INGESTION LAYER
├── CWC / AIKosh dataset / India-WRIS → reservoir storage, inflow (scheduled pull, e.g. daily)
├── India-WRIS (or Google Earth Engine as fallback) → evapotranspiration + soil moisture for command area
├── Google Earth Engine → Sentinel-2 NDVI for command area (crop presence/health)
├── IMD → rainfall data + forecast
        ↓
PROCESSING / ML LAYER (Python)
├── Command area demand estimation: combine ET + NDVI → per-zone water demand map
├── Reservoir inflow forecasting: time-series model (Prophet/ARIMA) predicting near-term storage trend
├── Release optimization: given available storage + demand map + rainfall forecast,
│   compute recommended release volume/schedule (constrained optimization, e.g. scipy/PuLP)
        ↓
DATABASE (PostgreSQL + PostGIS)
├── Reservoir time series, command area zones (geo), demand estimates, recommendations, historical releases
        ↓
BACKEND (FastAPI)
├── Serves processed data + recommendations to frontend
├── Runs/triggers scheduled data pipeline jobs
        ↓
FRONTEND (React + Leaflet + Recharts)
├── Reservoir status dashboard (storage trend, inflow, live level)
├── Command area demand map (color-coded by water stress, from ET+NDVI)
├── Release recommendation panel (this week's suggested schedule)
├── What-if simulator (adjust rainfall/storage assumptions, see updated recommendation)
```

## 8. Technology stack, with rationale

| Layer | Technology | Why |
|---|---|---|
| Reservoir/rainfall data access | CWC bulletin, AIKosh dataset, India-WRIS, IMD | Confirmed public, structured, regularly updated |
| ET/soil moisture data | India-WRIS direct modules (primary path); Google Earth Engine + NASA MODIS/SMAP (fallback) | India-WRIS may avoid needing a custom Earth Engine pipeline for this part |
| Crop presence/health data | Sentinel-2 via Google Earth Engine (NDVI) | Simple index computation — one of the gentler Earth Engine entry points |
| Data pipeline / cleaning | Python, pandas | Standard tabular/time-series wrangling |
| Forecasting | Prophet or ARIMA | Beginner-friendly, interpretable time-series forecasting for reservoir inflow/storage trend |
| Optimization | scipy.optimize or PuLP | Constrained optimization for release scheduling given demand + storage limits |
| Backend | FastAPI (Python) | Same language as ML pipeline, easy direct integration, modern and well-documented |
| Database | PostgreSQL + PostGIS extension | PostGIS is the correct tool for storing/querying geographic command-area/zone data |
| Frontend | React | Standard, component-based |
| Maps | Leaflet.js | Free, well-documented, for the command-area demand map |
| Charts | Recharts or Chart.js | For reservoir trend and analytics visualizations |

## 9. Research questions and paper structure

**Core research question:**
> "Can satellite-derived evapotranspiration and vegetation indices provide a more efficient basis for reservoir release scheduling than current rule-based/manual practices, and by how much could this reduce the reservoir-to-field water loss gap?"

**Sub-questions / testable pieces:**
1. **Validation** — does the satellite-based demand estimate correlate with real, known crop water stress events in the chosen command area (cross-checked against any available agriculture department drought/stress reports, similar in method to how the earlier-explored drought-detection paper built its ground truth from public government reports)?
2. **Comparison (headline result)** — build a baseline release schedule using the current rule-of-thumb/fixed-schedule approach, and compare it quantitatively against the satellite-informed optimized schedule, showing potential water savings or better distribution.
3. **Forecasting accuracy** — backtest the reservoir inflow/storage forecast against actual historical data (from CWC/India-WRIS historical records).

**Paper structure:**
1. Motivation — irrigation efficiency gap (cite the 68.4M ha / 40-60% efficiency / 95%→50% drop-off statistics), existing DSS literature gap
2. Method — data pipeline, demand estimation, forecasting, optimization approach
3. Result 1 — validation of satellite-based demand estimate
4. Result 2 — baseline vs. optimized schedule comparison
5. Result 3 — forecasting accuracy backtest
6. Discussion — limitations (no granular gate-release data available), responsible-use framing (see Section 11), future work toward operational validation

**Note on existing academic grounding:** this project sits within an established, real research category — Decision Support Systems (DSS) for irrigation water management — which the literature explicitly subdivides into: DSS based on AI/ML/fuzzy multi-criteria decision-making, DSS for real-time micro-irrigation operation, DSS for reservoir/tank management in water-deficit regions, and DSS for canal command water productivity and conjunctive surface/groundwater management. This project falls primarily into the third and fourth categories, giving it citable academic precedent rather than being a novel, unclaimed category.

## 10. App features / screens (the demo)

1. **Reservoir status dashboard** — live/historical storage trend, inflow, current level, forecast.
2. **Command area demand map** (Leaflet) — zones color-coded by satellite-estimated water stress (from ET + NDVI).
3. **Release recommendation panel** — this week's/period's suggested release schedule, with reasoning shown (demand vs. available storage vs. rainfall forecast).
4. **What-if scenario simulator** — adjust assumptions (e.g., delayed monsoon, reduced storage) and see the recommendation update.
5. **Analytics/validation view** — baseline vs. optimized schedule comparison charts, forecast accuracy backtest charts — this is where the core research result becomes visible/demoable rather than only living in the report.

*(Further screen elaboration, e.g., role-based views, explainability panels, or research-summary-in-app page, can be added later following the same pattern used for the earlier-explored satellite verification project, if desired.)*

## 11. Risks, legal/ethical considerations, and mitigations (all discussed and resolved)

- **Privacy/property rights on satellite imagery — not a real concern.** Sentinel-2 (~10m resolution) and MODIS (~250-500m resolution) cannot identify individuals, buildings, or private activity — pixels cover areas far larger than individual field plots. This data is open, government-sanctioned (ESA/NASA), and already used operationally by governments (including India's own ISRO/Bhuvan, IMD) for the same purpose. Land ownership does not include a legal right to prevent satellite observation from space — settled global practice underlying weather forecasting, crop insurance, and agricultural statistics everywhere. No real risk, provided the project sticks to aggregate satellite-derived data (ET, NDVI) and does not attempt to identify specific individuals/households.
- **Data availability — the real risk, now substantially de-risked.** Reservoir storage/inflow data is confirmed genuinely public and structured (Section 5). The remaining real limitation is the absence of public granular canal gate-release records (Section 6) — mitigated by explicitly scoping the project's output to reservoir/command-area-level recommendations, stated honestly as such.
- **Responsible-use framing — important for report/demo credibility.** A recommendation about real reservoir release has real consequences (crop failure, flooding, drinking water shortages downstream). The project must be explicitly framed as a **research decision-support prototype**, not a production-ready tool meant to override expert irrigation-officer judgment. This is not just a liability disclaimer — it is an honest and academically mature framing ("demonstrates feasibility and potential efficiency gains, with clear paths toward operational validation before deployment") that strengthens rather than weakens the report.
- **Licensing/attribution** — Sentinel, MODIS, IMD, CWC, and India-WRIS data all carry standard usage/attribution terms. Non-issue for an academic project, but sources should be properly cited in the report (standard academic practice), and the data should not be presented as originally the student's own.
- **Political/administrative sensitivity — mitigated via site selection.** Some major Indian reservoirs are involved in active interstate water-sharing disputes (e.g., Cauvery: Karnataka–Tamil Nadu; Krishna/Tungabhadra: Karnataka–Andhra Pradesh–Telangana; Mullaperiyar: Kerala–Tamil Nadu). These should be avoided — not due to real legal risk to a student project, but to avoid an unnecessary political-sensitivity layer unrelated to the project's actual technical contribution. **Safer candidate reservoirs, contained within a single state's operational control, with large data-rich profiles and defined command areas: Hirakud (Odisha), Koyna (Maharashtra), Ukai (Gujarat).** Final selection not yet made — to be decided in collaboration with the assistant when building begins, likely after checking specific data completeness for each candidate.

## 12. Objective and methodology (2-line versions, for report cover page)

**Objective:** To develop a satellite- and telemetry-informed AI decision support system that estimates real-time crop water demand across a reservoir's command area and recommends optimized water release schedules, reducing the reservoir-to-field irrigation efficiency gap in Indian canal irrigation systems.

**Methodology:** Reservoir storage/inflow data (CWC/India-WRIS) is combined with satellite-derived evapotranspiration and NDVI data (India-WRIS and/or Google Earth Engine/MODIS/Sentinel-2) to estimate spatial crop water demand across the command area; time-series forecasting (Prophet/ARIMA) predicts near-term reservoir trends, and constrained optimization generates a recommended release schedule, validated against historical data and a rule-based baseline, all served through a FastAPI + React fullstack application with interactive maps and dashboards.

## 13. Candidate project titles (style options, not yet finalized)

- *"Reservoir to Root: A Satellite-Informed Decision Support System for Canal Irrigation Release Scheduling"* (formal/academic)
- *"AquaFlow: AI-Based Optimization of Reservoir Release Scheduling Using Satellite-Derived Crop Water Demand"* (branded system name + descriptive subtitle — recommended pattern, matching the approach used for the earlier-explored project)
- *"Closing the Efficiency Gap: Remote Sensing and Optimization for Command Area Irrigation Management"*

## 14. Working style / expectations for continuation

- The student is new to Python-level AI/ML, fullstack development, and has **zero prior experience with satellite data, Sentinel imagery, or Google Earth Engine** — this must be accounted for by budgeting real, explicit learning time (not squeezed alongside other work) and by favoring the gentler technical paths identified in this brief (e.g., India-WRIS direct ET/soil-moisture data over a full custom Earth Engine pipeline, where feasible).
- The student explicitly wants to **learn concepts alongside the build**, not receive a black-box handoff — explanations of *why*, not just working code, are expected at each step.
- **Confirmed commitment: the assistant will actually build this project** — real, working code for every layer (data pipeline, ML/forecasting/optimization, FastAPI backend, React frontend, database schema) — directly in conversation, piece by piece, with visible working results, not just advice or description.
- The assistant can write and run: data pipeline code, ML/forecasting/optimization code, backend, frontend, database schema — directly and iteratively.
- The assistant **cannot** execute Google Earth Engine calls itself if that path is needed (requires the student's own Earth Engine credentials) — the student will need to run that specific piece, with guidance. Other data sources (CWC/AIKosh/India-WRIS downloads, IMD data) may not have this limitation and should be checked case by case.
- This is expected to unfold over **many sessions**, iteratively (build a piece → test → fix → next piece), not as a single one-shot delivery.
- **Timing: building has not started as of this document.** This brief exists purely for planning/context continuity. The student will return to begin actual building when ready.
- **Timeline: 10 months total.** A two-phase structure (core single-reservoir build, then research-depth extension — generalization to a second reservoir/command area if time allows, deeper causal/comparative analysis, possible publication attempt) is the likely shape, mirroring the structure used for the earlier-explored satellite verification project, though this has not yet been finalized in as much detail for this specific project as it was for that one.

## 15. Plain-language explanation (for quick/non-technical understanding)

Imagine a big water tank (a reservoir) supplying water to thousands of farms downstream through canals. Right now, the people managing that tank decide how much water to release mostly based on habit, a fixed calendar, or rough guesswork — not on actually knowing how thirsty the crops are *right now*. This causes two opposite problems simultaneously: sometimes **too much water** is released (wasted, tank runs lower than needed), and sometimes **too little** is released (crops suffer, farmers compensate by over-pumping groundwater, worsening India's groundwater crisis).

Satellites can actually "see" how thirsty crops are from space — not literally, but by measuring things like how much water is evaporating off fields and how healthy/green crops look, which together indicate how much water a region of farmland needs at that moment, for free, updated regularly. **The project, in one sentence:** build a smart dashboard that looks at (1) how much water is in the tank right now, (2) how thirsty the crops actually are right now (from satellites), and (3) whether rain is coming soon — and tells water managers "release this much water, to these areas, this week" instead of them guessing. Like a weather app, but for deciding how much water to release from a dam.

## 16. The solution, broken into five parts

1. **A "thirst map"** — a live map of the farmland fed by the reservoir, color-coded by which areas need water badly right now vs. which don't, built from free satellite data rather than ground sensors.
2. **A water forecast** — a prediction of how the reservoir's water level will trend over coming weeks, based on historical patterns, so managers aren't caught off guard.
3. **A smart recommendation engine** — combines the thirst map + water forecast + rain forecast to calculate the best release amount: enough to meet real crop need, without wasting water or risking a later shortage.
4. **A usable dashboard** — a website where an irrigation-officer-style user sees all of this visually, gets the recommendation, and can explore "what if" scenarios (e.g., a late monsoon).
5. **Proof it actually helps** — comparing the smart recommendation against what the old fixed-schedule approach would have done, with real numbers showing water saved or better used. This is what turns the project into a genuine research contribution rather than just an app.

## 17. Structured stage-by-stage plan

- **Stage 0 — Setup**: pick the reservoir/region (Hirakud, Koyna, or Ukai), set up Google Earth Engine account, set up dev environment.
- **Stage 1 — Learn the basics** (ongoing in parallel with Stage 2): Python fundamentals if needed; core satellite data concepts (what evapotranspiration and NDVI actually are, how to pull them); core fullstack concepts (what backend/frontend/database each do).
- **Stage 2 — Get the data flowing**: pull reservoir storage/inflow data (CWC/India-WRIS); pull satellite "thirst" data (ET + NDVI) for the chosen command area; clean and combine into one usable dataset.
- **Stage 3 — Build the "brain"**: build the water-level forecasting model; build the demand-estimation logic (satellite data → "this zone needs X water"); build the release-recommendation logic (the optimization part).
- **Stage 4 — Build the app around it**: backend serving all of the above; frontend (map, dashboard, recommendation screen, what-if simulator).
- **Stage 5 — Prove it works**: compare the system's recommendations against the old fixed-schedule approach (see Section 18 for the detailed three-way comparison design); write up results.
- **Stage 6 — Polish + present**: clean up app look/flow; prepare report/paper and live demo.

Each stage builds directly on the previous one, so no effort is wasted — this is the intended order of execution once building begins.

## 18. Where ML is actually used vs. rule-based/optimization — and why

This is an important distinction to understand and to state clearly in the report, since a thoughtful evaluator will likely ask "why not just use rules for everything, or why not ML for everything?" — the honest answer is that different parts of this system are different kinds of problems, and using the right tool for each is more correct, not less sophisticated.

**Where a model IS trained: reservoir inflow/storage forecasting.** Historical reservoir water-level/inflow data is fed into a time-series forecasting model (Prophet or ARIMA) that learns seasonal patterns, trends, and relationships in the data to predict near-term storage trends. This genuinely needs ML rather than a fixed rule because a rule like "release the same amount as last year on this date" breaks down in atypical years (delayed monsoon, unusually dry/wet season) — a trained forecasting model incorporates multiple correlated signals and adapts, and can express uncertainty (a likely range), which a fixed rule cannot.

**Where NO model is trained — and why this is the right call, not a shortcut:**
- **Demand estimation** (satellite data → "this zone needs X water") is mostly a **physical water-balance formula**: water need = evapotranspiration − effective rainfall − existing soil moisture. Evapotranspiration itself already comes from NASA's own physical model (not something to re-derive via ML), and this water-balance relationship is established, validated agricultural science. Training a neural network to "learn" an already-known physical relationship from scratch would produce a worse, less interpretable version of something already solved. NDVI-based crop/fallow detection is similarly a simple threshold check, not a trained classifier.
- **Release scheduling** (the actual recommendation) is a **constrained optimization problem** — maximize water delivered to demand, subject to not exceeding available storage — solved with methods like linear programming (scipy.optimize / PuLP), which is a different, older branch of computer science/math than machine learning. This is exactly the class of problem constrained optimization is built for: it reliably finds the mathematically best answer given clear constraints, whereas forcing an ML model to approximate the same answer would be less reliable and less explainable.

**This mix is intentional and matches real-world practice** — real decision support systems combine trained ML where patterns genuinely need to be learned from data (forecasting) with deterministic rules/optimization where the relationship is already well-understood (physical water balance, constrained release scheduling). Applying ML to every component isn't more sophisticated — it's often a sign of not matching the tool to the problem, which experienced evaluators notice.

**Planned experiment to make this explicit and defensible (extends Section 9's research questions):** a three-way comparison —
1. **Baseline 1**: pure fixed/calendar-based release (approximating likely current real-world practice)
2. **Baseline 2**: demand-formula + optimization, but using a naive "repeat last year" forecast instead of the trained model
3. **Full system**: demand-formula + optimization + ML-based forecast

Comparing these three head-to-head produces a clean, evidence-based answer to exactly where and how much the ML component helps — a stronger and more credible research finding than a vague claim that "AI makes it better," and a direct, evidence-backed answer to the "why not just use rules for everything" question.

## 19. Open decisions / what's needed to actually start building

- **Final reservoir/command area selection** — narrowed to Hirakud (Odisha), Koyna (Maharashtra), or Ukai (Gujarat) as safe, data-rich, single-state candidates; not yet finalized. Should be checked for actual data completeness (especially command area GIS boundaries and historical depth) before locking in.
- **Confirm whether India-WRIS can directly supply usable ET/soil-moisture data** (via download or accessible interface) or whether a Google Earth Engine fallback pipeline will be needed after all — not yet verified in practice.
- **Google Earth Engine account setup** — needed at minimum for Sentinel-2 NDVI (and MODIS ET/SMAP if used as fallback); student has not yet set this up; free but requires signup and short Google approval wait.
- **Weekly time availability** — not yet specified; needed to calibrate session-by-session pacing across the 10-month timeline.
- **Finalized project title** — options presented in Section 13, not yet chosen.
- **Detailed month-by-month Phase 1 / Phase 2 breakdown** — not yet written in the same granular detail as was done for the earlier-explored satellite verification project; should be produced once the reservoir site and data-access specifics (Section 15, first two bullets) are confirmed.

---

*This brief was generated from a planning conversation covering an extended exploration of BTech final-year project ideas before converging on this one. It reflects decisions made collaboratively; if any details here need revisiting (scope, site selection, timeline), that's expected and fine — treat this as a thorough starting point, not a locked spec.*
