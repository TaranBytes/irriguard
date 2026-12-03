-- Irriguard database schema (PostgreSQL 18 + PostGIS 3.7)
CREATE EXTENSION IF NOT EXISTS postgis;

-- Command-area mean daily weather, ET0 and rainfall (derived from public data)
CREATE TABLE IF NOT EXISTS weather_daily (
  date               date PRIMARY KEY,
  et0_mm             real,   -- FAO-56 PM, dew point bias-corrected
  et0_raw_mm         real,   -- FAO-56 PM, uncorrected MERRA-2 dew point
  tmean_c            real,
  tmax_c             real,
  tmin_c             real,
  rh_pct             real,
  wind2m_ms          real,
  solar_mj           real,
  command_rain_mm    real,   -- IMD gridded (2000–2025), else GPM IMERG; command-area box mean
  catchment_rain_mm  real,   -- same, catchment box mean
  rain_source        text,
  imerg_command_mm   real,
  imd_command_mm     real
);

-- Per-point ET0 (4 command points, 2 distinct MERRA-2 cells)
CREATE TABLE IF NOT EXISTS et0_point_daily (
  point     text NOT NULL,
  date      date NOT NULL,
  et0_mm    real,
  et0_raw_mm real,
  tmean_c   real, tmax_c real, tmin_c real, rh_pct real, wind2m_ms real, solar_mj real,
  PRIMARY KEY (point, date)
);

-- Command-area zones. PROTOTYPE geometry until official layers are loaded.
CREATE TABLE IF NOT EXISTS zones (
  zone_id   text PRIMARY KEY,
  name      text NOT NULL,
  status    text NOT NULL,
  verified  boolean NOT NULL DEFAULT false,
  geom      geometry(Polygon, 4326) NOT NULL
);
CREATE INDEX IF NOT EXISTS zones_geom_idx ON zones USING gist (geom);

-- Ukai reservoir readings: India-WRIS daily and CWC weekly (db/load_wris.py, db/load_cwc.py).
CREATE TABLE IF NOT EXISTS reservoir_daily (
  date            date PRIMARY KEY,
  level_m         real,
  live_storage_mcm real,
  inflow_cumecs   real,
  outflow_cumecs  real,
  source          text NOT NULL,
  provenance      text NOT NULL CHECK (provenance IN ('verified','simulated'))
);

-- MODIS NDVI per zone, interpolated daily, with the crop coefficient derived from it
CREATE TABLE IF NOT EXISTS ndvi_zone_daily (
  zone_id  text NOT NULL REFERENCES zones(zone_id),
  date     date NOT NULL,
  ndvi     real,
  kc_ndvi  real,
  PRIMARY KEY (zone_id, date)
);
