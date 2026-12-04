# How Indian dams actually release irrigation water: annotated sources

_Prepared 2026-12-04 for Irriguard (Ukai, Gujarat). Purpose: a citable basis for how the "fixed schedule" baseline is defined, and material for viva Q&A. Papers already in `RELATED_WORK_AND_NOVELTY.md` (Mujumdar & Ramesh 1997, Kumari & Mujumdar 2016, Kumar & Yadav 2020/2021, Shaikh et al. 2024, Sushanth et al. 2023, Murthy/Raju 1998 Bhadra, RTDSS) are not repeated except where noted._

**How each entry was checked.** *Opened*: the document or its publisher/abstract page was read. *Crossref*: authors, title, journal, volume and pages confirmed in the Crossref record. *Secondary*: only a mirror (e.g. SlideShare) could be read; check before citing in the final report. Nothing here is invented; if a detail is not stated in the source, the entry says so.

## The short answer

Across states, the literature describes three layers, and they work differently:

1. **Reservoir level: rule curves + a seasonal calendar.** Indian reservoirs fill June to October and are drawn down November to May. A rule curve sets *target storage levels* by date; it does not itself say how much to release. Operators release to planned seasonal irrigation demands (from the project report) and adjust by judgment. Most reservoirs are operated in isolation and on experience (CWC 2005; BIS IS 7323 draft 2025).
2. **Canal level: fixed rotations ("on/off" schedules, warabandi).** Below the dam, water is usually delivered on a fixed rotation (e.g. 28 / 21 / 14-day cycles in Maharashtra; 8-day distributary rotation and fixed weekly farm turns in Haryana). This is *supply-based*: water is shared by area and calendar, not by measured crop demand.
3. **Research and a few pilots: optimisation and real-time, demand-based operation.** Many papers (Andhra/Telangana, Karnataka, Himachal, Chhattisgarh, Maharashtra) show optimised or real-time policies beat historical or rule-curve operation in simulation. Adoption is rare: one IIT Bombay team notes dynamic rule curves "are not yet commonly used in India". The NITI Aayog Narayanpur (Karnataka) canal-automation case is a real example of moving to demand-based supply.

So a **calendar-driven, demand-blind fixed schedule is a fair stand-in for current practice at the canal level**, provided it is described as a simplification (real operators do adjust by judgment).

## A. Official guidance on how releases are decided

**A1. Central Water Commission (2005). _Real Time Integrated Operation of Reservoirs._ CWC, Reservoir Operation Directorate, New Delhi.** All-India; case studies of Bhakra-Beas (Punjab/HP), **Ukai-Kakrapar (Gujarat)** and Tehri (Uttarakhand).
- How release is decided: rule curves give target levels; "the rule curve as such does not give the amount of water to be released", which depends on demand, inflow and downstream conditions. Filling June to October, depletion November to May. Foreword: "Most of the reservoirs in India are operated in isolation" and managers rely on empirical methods and judgment.
- Ukai-specific: Section 7.2 (p. 45 onwards) reports a June 2000 ARSP monthly simulation of Ukai-Kakrapar that lowered flood-season rule levels without reducing irrigation reliability, with Table 7.1 "Irrigation demand in Ukai-Kakrapar system" and Table 7.4 "Recommended rule levels for Ukai reservoir". _The text extractor could not reach those pages; open the PDF on the laptop and read Section 7.2. It is the single most relevant official source for Ukai._
- Link: https://www.cwc.gov.in/sites/default/files/Real%20Integrated%20Operation%20of%20Reservoirs%20.pdf (Opened, first ~80 %)

**A2. Bureau of Indian Standards (2025). _IS 7323 (Second Revision) Operation of Reservoirs: Guidelines_, draft for comments, WRD 10 (27501), February 2025.** All-India standard.
- Rule curve = "the target level planned to be achieved in a reservoir"; separate rule curves for filling and depletion periods; in dry years "the draft ... should be curtailed by applying suitable factors"; the guidelines are general and "individual regulation schedules are required to be formulated" per project.
- Link: https://www.services.bis.gov.in/tmp/WCWRD9727501_07022025_2.pdf (Opened. It is a draft; cite the current IS 7323:1994 as the standard and this as the proposed revision. The `/tmp/` link may expire.)

**A3. Arora, H. L. (2024). _Rule Curve including case study of Tehri Dam._ Lecture slides, International Centre for Dams, IIT Roorkee, DS-503, 26 Sept 2024.** Tehri (Uttarakhand), with Damodar Valley (Jharkhand/WB) examples.
- Fixed calendar: fill 21 June to 31 October from MDDL to FRL; irrigation and drinking-water releases start 1 November. Releases rise when the level crosses the rule curve; spillway use follows the upper guide curve.
- Link: https://iitr.ac.in/Careers/static/ICED/Specialist_Lectures/Rule_Curve_HLA.pdf (Opened. Lecture slides by a former THDC director; fine for Q&A, weaker as a formal citation.)

## B. How water actually reaches fields: fixed rotations and warabandi

**B1. Hellegers, P. J. G. J., Perry, C. J. and Berkoff, J. (2007). Water pricing in Haryana, India. Ch. 8 in Molle, F. & Berkoff, J. (eds), _Irrigation Water Pricing_. CAB International.** Bhakra/Western Yamuna canal systems, **Haryana**.
- Warabandi ("fixed turn"): water "allocated in proportion to land"; distributaries rotate, "priorities shift every 8 days"; each farmer gets the full watercourse flow for a fixed time each week. Explicitly supply-based: "the cropping pattern is a response to a pattern of supply (crops to water)".
- Link: https://cgspace.cgiar.org/server/api/core/bitstreams/abe02c5d-f50b-4157-9790-a8f16541a3b2/content (Opened)

**B2. Gorantiwar, S. D. and Thokal, R. T. (2012). Application of GIS-based SWAT framework for water management of irrigation project under rotational water supply. SWAT International Conference 2012, New Delhi.** Sina medium irrigation project, Ahmednagar, **Maharashtra**.
- Releases follow fixed rotations: Kharif (June to Oct) 28 days, Rabi (Nov to Feb) 21 days, summer (Mar to May) 14 days. The model then tests release rate, irrigated area share and depth as alternative allocation rules.
- Link: https://swat.tamu.edu/media/56603/C2-1-Gorantiwar.pdf (Opened)

**B3. Mishra, A., Verma, H. C. and Singh, R. (2008). Alternative rotational delivery scheduling for better water regime in canal command. _J. Irrigation and Drainage Engineering_ 134(2), 175–184. doi:10.1061/(ASCE)0733-9437(2008)134:2(175).** Phulnakhara distributary, Puri main canal, **Odisha**.
- Existing practice is continuous canal delivery; five fixed on/off rotations tested (7-7, 10-10, 15-15, 10-7, 15-7 days). 7 days on / 7 off was best and saved about 10 % of water versus actual supply.
- Link: https://ascelibrary.com/doi/abs/10.1061/(ASCE)0733-9437(2008)134:2(175) (Opened abstract + Crossref)

**B4. Sakthivadivel, R., Thiruvengadachari, S. and Amarasinghe, U. A. (c. 1997–98). Intervention analysis of an irrigation system using a structured system concept. IWMI, in FAO document X6626E.** Bhadra project, **Karnataka**.
- The design was a "structured system": intermittent distributary supply on a fixed calendar (kharif mid-May to mid-October, rabi mid-November to mid-April) with rabi zones rotated. In practice start dates drifted, rotation was dropped in 1992–93 and the canal ran continuously from 1994; operation moved from supply management toward demand management under farmer pressure.
- Link: https://www.fao.org/4/x6626E/x6626e07.htm (Opened. Year inferred from content; the page carries none.)

**B5. NITI Aayog (2020). Improvement in water use efficiency through canal automation under PMKSY-AIBP ERM project at Narayanpur Left Bank Canal, Karnataka. Best Practices, Water Resources Sector, Case Study 2.** Narayanpur LBC (Upper Krishna), **Karnataka**.
- Problem stated as "violation of rotational / warabandi schedule affecting water supply at tail ends". Fix: water users' committees raise demand, the system builds a demand report and schedule, and SCADA operates gates; "water was delivered to the tail end reaches for the first time." A real Indian move from fixed rotation to demand-based supply.
- Link: https://dmeo.gov.in/sites/default/files/2021-08/Package9_WaterResources_CaseStudy2.pdf (Opened)

## C. Studies that compare actual or rule-curve operation with optimised policies

**C1. Sunil, A., Singh, R. and Molakala, M. (2024). Adaptive (re)operations facilitate environmental flow maintenance downstream of multi-purpose reservoirs. arXiv:2404.18535 (preprint, IIT Bombay).** Nagarjuna Sagar, Krishna river, **Telangana/AP**.
- Current rule: release "first for demand satisfaction, followed by hydropower and MEF". Baseline is historical releases (1968–83). Storage-dependent adaptive rules perform better, but "dynamic rule curves ... are not yet commonly used in India".
- Link: https://arxiv.org/abs/2404.18535 (Opened. Preprint; no journal version found.)

**C2. Prasad, A. S., Umamahesh, N. V. and Viswanath, G. K. (2013). Short-term real-time reservoir operation for irrigation. _J. Water Resources Planning and Management_ 139(2), 149–158. doi:10.1061/(ASCE)WR.1943-5452.0000234.** Nagarjuna Sagar project, **AP/Telangana**.
- Releases to each main-canal offtake set each period from current storage, forecast inflow and crop targets, then updated with observed soil moisture. The closest Indian analogue to Irriguard's daily, demand-driven loop.
- Link: https://ascelibrary.com/doi/10.1061/(ASCE)WR.1943-5452.0000234 (Opened abstract + Crossref)

**C3. SeethaRam, K. V. (2021). Three level rule curve for optimum operation of a multipurpose reservoir using genetic algorithms. _Water Resources Management_ 35(1), 353–368. doi:10.1007/s11269-020-02738-7.** Bhadra reservoir, **Karnataka**.
- Monthly GA-optimised rule curve with dry / normal / wet target storages chosen by start-of-period storage; 15-year simulation with historical inflows gave more hydropower with no loss of irrigation supply.
- Link: https://ideas.repec.org/a/spr/waterr/v35y2021i1d10.1007_s11269-020-02738-7.html (Opened abstract)

**C4. Vedula, S., Mohan, S. and Shrestha, V. S. (1986). Improved operating policies for multipurpose use: a case study of Bhadra reservoir. _Sadhana_ 9(3), 157–176. doi:10.1007/BF02811963.** Bhadra, **Karnataka**.
- Optimisation + simulation over 52 years of monthly flows; compared with **11 years of actual operation**, improved policies raised hydropower without undue irrigation shortfall. Classic "actual vs optimised" comparison.
- Link: https://link.springer.com/doi/10.1007/BF02811963 (Opened abstract)

**C5. Adeloye, A. J., Soundharajan, B.-S., Ojha, C. S. P. and Remesan, R. (2016). Effect of hedging-integrated rule curves on the performance of the Pong reservoir (India) during scenario-neutral climate change perturbations. _Water Resources Management_ 30(2), 445–470. doi:10.1007/s11269-015-1171-z.** Pong (Beas), **Himachal Pradesh**.
- Conventional rule curves versus hedging (supply cut to 0.827 of demand between the critical and lower curve, nothing below the lower curve). Hedging cut vulnerability from 61 % to 20 % in the historical run.
- Link: https://link.springer.com/doi/10.1007/s11269-015-1171-z (Opened abstract)

**C6. Dabral, R., Sandhu, H. A. S. and Cherubini, C. (2024). Metaheuristic algorithms for optimization of reservoir operations on Ravishankar Sagar reservoir. _Urban Water Journal_ 21(5), 656–669. doi:10.1080/1573062X.2024.2329095.** Ravishankar Sagar (Mahanadi), **Chhattisgarh**.
- Monthly (1989–2016) GA / NSGA-II / NSGA-III / ε-MOEA versus a "conventional policy" defined by rule curves and release policies. The paper does not detail the existing rules.
- Link: https://arts.units.it/retrieve/34b6064e-0366-495a-bf42-7517688b3f78/Metaheuristic%20algorithms%20for%20optimization%20of%20reservoir%20operations%20on%20Ravishankar%20Sagar%20reservoir-Post_print.pdf (Opened, author post-print)

**C7. Sharma, K. M., Pattewar, D. V. and Dahe, P. D. (2011). Comparison of actual release schedule and optimal operation of Isapur reservoir, India. _Int. J. Civil Engineering Research and Development_ 1(2), 21–29.** Isapur (Upper Penganga), **Maharashtra**, single-purpose irrigation.
- LP yield model versus 11 years of actual releases: actual releases were negligible in kharif despite the project-report plan, heavier in rabi and hot weather, and averaged 370 MCM against a 528 MCM optimal 75 %-reliable yield.
- Link: https://www.slideshare.net/slideshow/3-comparison-of-actual-release-schedule-and-optimal/23732844 (Secondary: read via SlideShare only, low-tier journal. Useful as evidence that actual releases depart from the planned schedule; verify before citing.)

## D. Context from news (not research, do not cite as evidence of method)

- **The Tribune (19 May 2025), "BBMB allocates water as per demand of partner states".** The BBMB Technical Committee sets Bhakra/Pong releases to Punjab, Haryana and Rajasthan in periodic meetings against state demands and canal "safe carrying capacity"; filling/depletion-period accounting is on "conventional values". https://www.tribuneindia.com/news/haryana/bbmb-allocates-water-as-per-demand-of-partner-states (Opened)

## Which sources justify the fixed-schedule baseline

Best for the report's baseline definition, in order:
1. **CWC 2005 (A1)**: official, all-India, and covers **Ukai-Kakrapar itself**. Supports "seasonal filling/depletion calendar, rule-curve targets, releases set by planned demand and operator judgment". Read Section 7.2 on the laptop and quote the Ukai demand table if possible.
2. **Hellegers et al. 2007 (B1)** and **Gorantiwar & Thokal 2012 (B2)**: show canal delivery in India is a fixed rotation that does not respond to daily crop demand. B2 gives concrete Maharashtra rotation lengths that a fixed schedule can mirror.
3. **BIS IS 7323 (A2)**: standard definition of a rule curve and the filling/depletion split.
4. **Sunil et al. 2024 (C1)**: a recent statement that adaptive rules are not yet common in Indian practice.

Suggested wording for the report: _"The fixed-schedule baseline releases a pre-set seasonal volume on a calendar, independent of daily crop demand, in line with the rule-curve and rotational-supply practice described for Indian reservoirs (CWC, 2005; BIS IS 7323) and canal commands (Hellegers et al., 2007; Gorantiwar & Thokal, 2012). It is a simplification: real operators also adjust releases by judgment."_

Caveat to state openly: no source gives Ukai's actual release schedule (see `UKAI_CANAL_FACTS.md`), so the baseline's *numbers* are Irriguard's assumption, while its *form* is supported by the literature.

## Useful for Q&A

- **"Is the fixed schedule a straw man?"** Real systems run on rotations and calendars (B1, B2, B4), and actual releases often depart even from those plans (B4, C7). Irriguard's baseline is a simple, transparent version, and the evaluation reports where it wins (demand met).
- **"Don't operators already respond to demand?"** At the board level, yes, periodically (BBMB, D; Nagarjuna Sagar's demand-first rule, C1). But daily, field-level, demand-responsive release needs telemetry and automation, which is rare. Narayanpur (B5) is a recent pilot.
- **"Has anyone shown optimised operation beats actual operation in India?"** Yes, repeatedly in simulation: Bhadra (C3, C4), Pong (C5), Isapur (C7), Ravishankar Sagar (C6), Nagarjuna Sagar (C1, C2). None is daily, satellite-driven and open, which is Irriguard's niche (see `RELATED_WORK_AND_NOVELTY.md`).
- **"Why only irrigation?"** CWC (A1) and Tehri (A3) show flood rule levels and hydropower also shape releases. Irriguard keeps those as constraints or out of scope.
- **"What would rotation look like at Ukai?"** Unknown from public sources. Ask Ukai/Kakrapar canal officials or the Gujarat WRD circle office if possible before the final report.
