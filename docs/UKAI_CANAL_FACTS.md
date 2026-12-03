# Ukai–Kakrapar canals and storage: verified facts (checked 2026-12-03)

Checked after Sahib found AI-search summaries that disagreed with the model. Each figure below names its source.

**Status:** fixes 1, 2 and 4 under "Recommended model fixes" are now in the backend (fix 4 without the sensitivity run mentioned in fix 2); fix 3 was applied only as the zone-to-canal split. The "Model" notes below describe the code **before** those changes. "Model" is what `~/Desktop/irriguard major/backend` uses today.

## The canal system (three main canals, not two)
| Canal | Starts at | Design capacity | Gross command | Culturable command (CCA) | Source |
|---|---|---|---|---|---|
| Ukai Left Bank Main Canal (ULBMC) | Ukai dam | **35.0 m³/s**, 121 km | 121,410 ha | 66,168 ha | Gujarat NWRWS dept page [1]; CCA also in [4] |
| Kakrapar Left Bank Main Canal (KLBMC) | Kakrapar weir | **85.63 m³/s** (≈3,024 cusecs) | 247,000 ha | 145,335 ha | IOSR 2014 [5], IJIRST 2015 [3]; CCA also in MDPI [6] |
| Kakrapar Right Bank Main Canal (KRBMC) | Kakrapar weir | **70.23 m³/s** (≈2,480 cusecs, "original") | 100,220 ha | 58,745 ha (MDPI says 113,123) | IOSR 2014 [5], IJIRST 2015 [3], IJSRD 2014 [4] |

- News (All Gujarat News, Sept 2025 [7], reporting a 2024 Assembly reply): KRBMC now 3,500 cusecs (≈99 m³/s), KLBMC 3,850 cusecs (≈109 m³/s). Not an official document; treat as "reported".
- The screenshot claims "RBC 3,000 cusecs since 2012, 4,200 proposed": the 2,400–2,500 cusec original is confirmed; 3,000 / 4,200 were **not found** in any source read. A 90-day KRBMC closure for capacity works (Dec 2025 – Feb 2026) is reported [7][8].
- The screenshot's "LBC 35 m³/s, 121 km" is the **Ukai** Left Bank Main Canal, not the Kakrapar Left Bank Canal. The summary merged the two.

**Total design capacity ≈ 191 m³/s** (35 + 85.6 + 70.2), or ≈ 243 m³/s if the 2024 reported figures are right.
**Model:** LBC 96 + RBC 144 = 240 m³/s, split by Wikipedia areas (left 1,522 km², right 2,275 km²).
**Finding:** the model's total is in the right range, but the **split is backwards**. Every department source makes the left bank the bigger side (ULBMC + KLBMC ≈ 121 m³/s, 368,000 ha gross) and the right bank smaller (≈70 m³/s, 100,000 ha gross). Wikipedia's 1,522 / 2,275 km² do not match the hectare figures in any department source.

## Storage: gross vs live
| Figure | Value | Source |
|---|---|---|
| Gross storage at FRL (revised) | 7,414 MCM | Gujarat NWRWS [1], CGPIT visit report [2], Wikipedia |
| Live (effective) storage | **6,730 MCM** | Gujarat NWRWS [1] (6,729.9), Wikipedia (6,730) |
| Dead storage below RL 82.296 m | **684 MCM** | Gujarat NWRWS [1], [2] |
| FRL | 105.156 m | all sources |

- India-WRIS labels 7.414 BCM "Live Cap FRL", but its own readings show it is **gross**: at level 84.03 m (only 1.7 m above dead-storage level) it reports 874 MCM, i.e. ≈684 dead + ≈190 live.
- **Model impact:** the model treats 7,414 as live and sets the storage floor at 5 % of 7,414 = **371 MCM, below the 684 MCM dead storage**. The fixed-schedule baseline in the season replay ended at that floor, i.e. below MDDL, which the dam cannot physically release. "% full" in the app is gross %, slightly higher than true live %.
- MDDL 82.30 m (SANDRP) matches the dead-storage level RL 82.296 m.

## Release practice
- No official canal release schedule or rule curve was found in any source.
- One report: "800 cusecs through the canal" (≈23 m³/s), Aug 2025, canal not named, during monsoon [9]. The screenshot's "600–800 cusecs in winter" and "1,500–2,200 cusecs in summer for Surat" are **unconfirmed**.
- Rule level 102.11 m held until 1 Sept (monsoon flood rule curve) [9]. Rule curves are a flood-safety rule, not the irrigation schedule.
- Allocation 2.62 Maft (Kakrapar) + 0.59 Maft (ULBMC) = 3,960 MCM is labelled "irrigation requirement" in a student visit report [SCET 2017]; actual Ukai irrigated area 2008–13 was 30,000–44,000 ha per year [1], far below the CCA. So the real system probably releases much less than the full allocation.

## Recommended model fixes (for the end-sem rebuild)
1. Storage floor = dead storage 684 MCM (or MDDL), not 5 % of 7,414. Show live % = (S − 684) / 6,730.
2. Canal capacities: Left bank (ULBMC + KLBMC) ≈ 121 m³/s, Right bank (KRBMC) ≈ 70 m³/s (design, 2014); optionally a sensitivity run with the 2024 reported values.
3. Rebalance zone areas / splits to the department CCAs instead of Wikipedia km².
4. Re-run the season replay; the fixed baseline (189 m³/s) is now ≈ total design capacity, so describe it as "full design allocation", not observed practice.

## Sources
1. Gujarat Narmada, Water Resources, Water Supply & Kalpsar Dept, Ukai page: https://guj-nwrws.gujarat.gov.in/showpage.aspx?contentid=1601&lang=English
2. CGPIT Ukai visit report (2016): https://cgpit-bardoli.edu.in/wp-content/uploads/2017/11/Ukai-Visit.pdf ; SCET academic visit report (2017): https://scet.ac.in/upload/files/2014/Report-on-ACADEMIC-VISIT-TO-UKAI-DAM.pdf
3. IJIRST 2015, Economic Analysis for Modernization of KRBMC: http://www.ijirst.org/articles/IJIRSTV1I8039.pdf
4. IJSRD 2014, Seepage Losses in KRBMC: http://www.ijsrd.com/articles/IJSRDV2I2039.pdf
5. IOSR-JMCE 2014, Modernization of KRBMC: https://www.iosrjournals.org/iosr-jmce/papers/vol11-issue4/Version-5/A011450104.pdf
6. MDPI Environ. Sci. Proc. 25(1):93: https://www.mdpi.com/2673-4931/25/1/93
7. All Gujarat News, Sept 2025: https://allgujaratnews.in/en/kakrapar-canal-guj-govt-left-50-thousand-farmers-in-trouble/
8. The Blunt Times, Sept 2025: https://theblunttimes.in/surat-kakrapar-right-bank-canal-closure-threatens-rs-200-cr-crop-loss/50988/
9. DeshGujarat, 19 Aug 2025: https://deshgujarat.com/2025/08/19/ukai-dam-near-rule-level-over-1-27-lakh-cusecs-water-inflow-98000-cusecs-discharge/
10. Wikipedia, Ukai Dam: https://en.wikipedia.org/wiki/Ukai_Dam
