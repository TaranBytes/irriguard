# CWC weekly reservoir bulletin: Ukai live storage

- **Source:** Central Water Commission, Water Management Directorate, weekly "Live Storage Status of ~146–161 Reservoirs in the Country" (issued Thursdays). Listing: https://cwc.gov.in/reservoirs-storage-bulletin. Each row of `ukai_weekly_cwc_bulletin.csv` carries its PDF URL (`pdf_url`). The PDFs themselves (2–5 MB each) were not kept.
- **Retrieved:** 2026-12-03 with `data/scripts/fetch_cwc_ukai.py` (downloads each PDF to a scratch folder, `pdftotext -layout`, reads Ukai's row, deletes the PDF). 99 bulletins parsed, 0 failed.
- **Coverage:** weekly, 2023-06-01 → 2025-05-08 (newest bulletin listed on the CWC site when checked). Nothing after 8 May 2025 is on that page.
- **Fields:** `as_on_date`, `level_m`, `live_storage_bcm` (CWC "live storage"), `pct_of_live_capacity` (of 6.615 BCM, CWC's live capacity at FRL; at full the value is capped at 6.615).
- **Conversion to the model's gross storage:** checked on the 28 weeks that overlap India-WRIS (Jun–Dec 2023). Level agrees to 0.007 m (sd 0.02). India-WRIS storage = CWC live storage + 689 MCM on average (sd 27), which matches the 684 MCM dead storage below 82.30 m. So **gross = CWC live + 684 MCM**. At full reservoir CWC caps live storage at 6,615, so gross is understated by up to ~100 MCM there.
- **Quirks:** some listing dates differ from the "as on" date inside the PDF (the PDF date is used); date formats vary (dd.mm.yyyy, dd-mm-yy, yyyy-mm-dd).
