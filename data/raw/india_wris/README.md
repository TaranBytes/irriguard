# India-WRIS: Ukai daily level and live storage

- **File:** `ukai_level_storage_daily_2001_2026.xlsx` (original download, untouched; renamed from "Daily Reservoir Level & Storage Timeseries Timeseries data for Gujarat agency for period 2001-01-01 to 2026-12-01.xlsx").
- **Source:** India-WRIS Water Data Online, Reservoir viewer → Data / Report Download. Source = Gujarat (state agency), Report = Level & Storage Timeseries, State = Gujarat, District = Tapi, Reservoirs = Ukai + Ukai Reservoir, Timestep = Daily, 2001-01-01 → 2026-12-01. Downloaded 2026-12-02 (purpose form filled by Sahib). No account needed.
- **Columns:** State, District, Reservoir Name, Agency Name, Date, FRL (m), Live Cap FRL (BCM), Level (m), Current Live Storage (BCM).
- **Coverage:** only "Ukai" (Gujarat agency) returned rows. 3,707 days with readings, 2009-01-02 → 2023-12-12. 2009–2017 about every other day; 2018 onward nearly daily. Nothing after 2023-12-12.
- **Fixed values:** FRL 105.156 m, live capacity at FRL 7.414 BCM (7,414 MCM).
- **QC (in `backend/app/db/load_wris.py`):** days with blank level and 0 storage are treated as missing (1,747 rows); one level of 329.84 m (typo) dropped. Storage converted BCM → MCM.
- **No inflow/outflow** in this export.
