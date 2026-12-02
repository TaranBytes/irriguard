# NASA AppEEARS: MODIS NDVI per zone

- **Request:** `irriguard_ndvi_zones` (task dc59f470-a8ce-440b-ad69-38b833e40e07), submitted 2026-12-02 on Sahib's Earthdata account, downloaded 2026-12-02.
- **Area:** the six prototype zones (`data/geo/prototype_zones.geojson`); aid0001…aid0006 = zones A…F.
- **Product:** MOD13Q1.061 (Terra MODIS vegetation indices, 250 m, 16-day). Layers `_250m_16_days_NDVI` and `_250m_16_days_pixel_reliability`.
- **Dates:** composites 2014-12-19 → 2026-11-01 (274 per zone).
- **Files kept:** `MOD13Q1-061-Statistics.csv` (zone NDVI stats), `…pixel-reliability-Statistics-QA.csv` (pixel counts per reliability class), the two lookup tables and `…VI-Quality-Statistics-QA.csv`. GeoTIFFs not downloaded (stats are enough).
- **Cloud:** usable composites (≥ 50 % good or marginal pixels): ~100 % Oct–May, 25 % June, 1 % July, 17 % August, 69 % September.
- **Processing:** `backend/app/pipeline/ndvi.py` → `data/processed/ndvi_zone_daily.csv`, Kc = 1.457·NDVI − 0.1725 (Kamble, Kilic & Hubbard 2013), daily interpolation, gaps > 48 days left empty.
