# Irriguard data: what you need to download by hand

**Status, December 2026:** steps 1 (India-WRIS storage), 2 (IMD rain) and 3 (AppEEARS NDVI) are done. Step 4 has not been done. For step 5, the figures in use are sourced in `../docs/UKAI_CANAL_FACTS.md`; the YAML template is still empty. The text below is the original instructions.

_Written 2026-10-04. The Claude cloud session cannot reach indiawris.gov.in, imdpune.gov.in, cwc.gov.in, AppEEARS or Earth Engine (the network policy returns 403 for them). Everything below is for you to run on your own laptop. Website menu names can change; if a step does not match what you see, note what you did instead in the source README._

Upload each file into the project (drag it into the thread is fine) and say which step it is from. Claude will move it into `data/raw/<source>/`, record its provenance, run the quality check, and wire it into the pipeline.

---

## 1. India-WRIS: Ukai daily level and storage (most important)

1. Go to https://indiawris.gov.in and register (free). Log in.
2. Open **Surface Water → Reservoir** (sometimes listed as "Reservoir Level & Storage" under Data / Water Data).
3. Filter: **State = Gujarat**, **Basin = Tapi**, **Reservoir = Ukai**. Agency should be CWC.
4. Time step **Daily**. Date range **01-01-1990 to today** (if the site limits the range, do it in chunks, e.g. 5 years each).
5. Select all available parameters: **Level (m)**, **Live storage (MCM / BCM)**, and **Inflow / Outflow** if they are offered.
6. Download as **CSV or Excel**.
7. Name the files `ukai_reservoir_daily_<startyear>_<endyear>.csv` (or `.xlsx`), e.g. `ukai_reservoir_daily_1990_1994.csv`.
8. While you are on the Ukai page, take a screenshot or copy the text of any **project details** shown (FRL, MDDL, capacities). Save as `ukai_wris_project_page.png` / `.txt`. These feed step 5.

**What Claude does next:** merge the chunks, check units (some downloads mix BCM and MCM), list gaps, back-calculate inflow from the storage change if inflow is missing (plan A2), and replace the demo reservoir series in the app.

## 2. IMD gridded rainfall and temperature

Runs on your laptop with Python 3.9+ (about 10–20 minutes, a few hundred MB temporary download).

```bash
pip install imdlib xarray netCDF4 pyyaml pandas
cd irriguard/data          # the project folder, so the script finds study_area.yaml
python scripts/local_fetch_imd.py
```

This downloads IMD rainfall (0.25°) and Tmax/Tmin (1°) for 2000 to last year, cuts them to the catchment and command boxes, and writes small files into `data/raw/imd/`. **Upload only the `data/raw/imd/` folder** (zip it), not `imd_download/`.

If imdlib fails (IMD changes its site from time to time), download manually from https://www.imdpune.gov.in/cmpg/Griddata/Rainfall_25_Bin.html, one `.grd` per year 2000–2025, and upload them zipped as `imd_rain_grd_2000_2025.zip`.

**What Claude does next:** compare IMD (gauge-based) with the IMERG satellite rainfall already downloaded, and use IMD as the primary `P` and catchment-rain input.

## 3. NASA AppEEARS: MODIS NDVI per zone

1. Create a free NASA Earthdata login at https://urs.earthdata.nasa.gov/users/new.
2. Go to https://appeears.earthdatacloud.nasa.gov → **Extract → Area**.
3. **Start a new request.** Name it `irriguard_ndvi_zones`.
4. Upload the zone file `data/geo/prototype_zones.geojson` (the six prototype zones from the app; they are not official boundaries, and the results will be labelled that way until real zones replace them).
5. Dates **01-01-2000 to today**, not recurring.
6. Layers: search **MOD13Q1.061**, add `_250m_16_days_NDVI` and `_250m_16_days_pixel_reliability`. (Optional: **MOD16A2GF.061** `ET_500m` for demand validation.)
7. Output format **GeoTIFF**, projection **Geographic**. Submit.
8. When the email arrives, open the request → **Download**. You need only the CSV files whose names end in `-Statistics.csv` (and `-QA-Statistics` if present). Upload them as they are.

**What Claude does next:** turn the 16-day zone NDVI into daily Kc (with the reliability flag), so the demand model uses satellite Kc instead of the demo values.

## 4. India-WRIS: soil moisture and evapotranspiration (2018 onward)

1. Same login as step 1. Open **Soil Moisture** (and then **Evapotranspiration**) under the hydro-meteorology / NHP section.
2. Filter **State = Gujarat**, **District = Surat**, then repeat for **Tapi**, **Navsari**, **Bharuch**.
3. Time step **Daily**, from **01-06-2018** to today.
4. Download CSV. Name them `wris_soilmoisture_<district>_2018_<year>.csv` and `wris_et_<district>_2018_<year>.csv`.
5. If the module only shows maps without a download, take a screenshot of the page and its menu, and upload that so Claude can work out another route.

**What Claude does next:** replace the demo soil-moisture factor `f(SM)` with the modelled district values (labelled "modelled", not measured) and use the ET series to validate computed crop ET.

## 5. Fixed limits (FRL, MDDL, rule curve, canal capacities)

These are numbers from documents. For each one you find, note the document and page.

- India-WRIS project page for "Ukai" (from step 1.8).
- Gujarat NWRWS&K department page for Ukai.
- CWC National Register of Large Dams (NRLD) PDF, Gujarat section.
- Papers: search Google Scholar for "Ukai reservoir operation", "Ukai Kakrapar command", "Ukai rule curve".

Upload the PDFs or screenshots. Claude fills `raw/limits/ukai_parameters.yaml` (every value currently null) with the value, unit, source and a verified flag, and only then replaces the demo limits in the app.

## 6. Optional: confirm the study-area boxes

`data/study_area.yaml` holds the dam location, catchment box, command box and four weather points. They are approximate. If your guide or a paper has a command-area map, upload it and Claude will tighten them.
