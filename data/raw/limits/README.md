# Fixed Ukai system limits (to be collected from documents)

FRL, MDDL, capacities, rule curve, canal capacities. These come from documents, not downloads, and go into `ukai_parameters.yaml` with a source and a verified flag per value. Steps: `../../MANUAL_STEPS.md` section 5.

The YAML is still an unfilled template and the app does not read it. The values in use are in `backend/app/models/reservoir.py`, with sources in `docs/UKAI_CANAL_FACTS.md`.
