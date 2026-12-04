from fastapi.testclient import TestClient

from backend.app.main import app
from backend.app.pipeline.et0 import et0_fao56

client = TestClient(app)


def test_health():
    assert client.get("/api/health").json() == {"status": "ok"}


def test_weather_daily_envelope():
    r = client.get("/api/weather/daily?last_days=5").json()
    assert len(r["data"]) == 5
    old = client.get("/api/weather/daily?start=2023-05-01&end=2023-05-05").json()
    assert old["provenance"] == "verified"
    assert {d["et0_source"] for d in old["data"]} == {"NASA POWER"}


def test_weather_daily_reaches_today_without_forecast_days():
    today = client.get("/api/meta/dates").json()["data"]["today"]
    r = client.get("/api/weather/daily?start=2026-06-01").json()
    last = r["data"][-1]
    assert last["date"] == today  # nothing later than today
    assert last["et0_mm"] is not None and last["et0_source"] == "Open-Meteo"
    dates = [d["date"] for d in r["data"]]
    assert dates == sorted(set(dates))
    assert r["provenance"] == "model"


def test_et0_fao56_example_17():
    # FAO-56 Example 17-like check: hot dry day gives several mm/day, sane range
    v = float(et0_fao56(tmean=30.0, tmax=36.0, tmin=24.0, tdew=18.0, u2=2.0, pressure_kpa=100.8, rs_mj=22.0, ra_mj=38.0))
    assert 5.0 < v < 9.0


def test_zones_from_postgis():
    r = client.get("/api/geo/zones").json()
    feats = r["data"]["features"]
    assert len(feats) == 6
    assert all(f["properties"]["area_ha"] > 0 for f in feats)


def test_decision_respects_canal_capacity_and_storage_floor():
    r = client.get("/api/decision?date=2026-04-15").json()["data"]
    assert r["status"] == "Optimal"
    rel = r["recommendation"]["by_canal_cumecs"]
    assert rel["lbc"] <= 120.6 + 1e-6 and rel["rbc"] <= 70.2 + 1e-6
    assert all(p["storage_end_mcm"] >= r["reservoir"]["floor_mcm"] - 1e-3 for p in r["plan"])
    assert 0 <= r["recommendation"]["demand_met"] <= 1


def test_decision_hedges_when_storage_is_low():
    full = client.get("/api/decision?date=2026-04-15&storage_pct=80&hedge=2").json()["data"]
    low = client.get("/api/decision?date=2026-04-15&storage_pct=12&hedge=2").json()["data"]
    assert low["recommendation"]["release_cumecs"] < full["recommendation"]["release_cumecs"]


def test_decision_uses_verified_storage_when_observed():
    r = client.get("/api/decision?date=2023-04-15").json()["data"]
    assert r["reservoir"]["provenance"] == "verified"
    assert 0 < r["reservoir"]["storage_mcm"] <= 7414


def test_evaluation_summary_present():
    r = client.get("/api/evaluation").json()["data"]["summary"]
    assert r["irriguard"]["released_mcm"] < r["fixed"]["released_mcm"]
    assert r["irriguard"]["water_productivity_pct"] > r["fixed"]["water_productivity_pct"]


def test_all_read_endpoints_are_json_safe():
    for u in ["/api/reservoir/observed", "/api/reservoir/series", "/api/releases/inferred", "/api/demand/kc-compare",
              "/api/ndvi/zones", "/api/demand/series", "/api/evaluation", "/api/forecast/backtest", "/api/weather/climatology"]:
        assert client.get(u).status_code == 200, u


def test_dead_storage_is_never_released():
    r = client.get("/api/decision?date=2023-05-13&storage_pct=2&canal_scale=1.5").json()["data"]
    assert r["reservoir"]["floor_mcm"] == 684.0
    assert all(p["storage_end_mcm"] >= 684.0 - 1e-3 for p in r["plan"])
    assert r["reservoir"]["live_capacity_mcm"] == 6730.0


def test_fixed_baseline_respects_canal_capacity():
    from backend.app.models.baseline import FIXED_SCHEDULE
    from backend.app.models.reservoir import CANAL_CAP_CUMECS
    assert all(FIXED_SCHEDULE[c] <= CANAL_CAP_CUMECS[c] for c in FIXED_SCHEDULE)


def test_canals_stay_charged_in_season_and_gates_change_gradually():
    r = client.get("/api/decision?date=2025-05-10").json()["data"]
    ops = r["operations"]
    assert ops["in_season"] is True
    rel = r["recommendation"]["by_canal_cumecs"]
    for c in ("lbc", "rbc"):
        assert rel[c] >= ops["min_flow_cumecs"][c] - 0.2
        assert abs(rel[c] - ops["prev_release_cumecs"][c]) <= ops["ramp_cumecs_per_day"][c] + 0.2


def test_operating_rules_can_be_switched_off():
    on = client.get("/api/decision?date=2025-05-10&ops=true").json()["data"]["recommendation"]["release_cumecs"]
    off = client.get("/api/decision?date=2025-05-10&ops=false").json()["data"]["recommendation"]["release_cumecs"]
    assert on > off


def test_evaluation_experiments():
    d = client.get("/api/evaluation/experiments").json()["data"]
    assert {"2022", "2024", "2018", "2019"} <= set(d["seasons"])
    for k, s in d["seasons"].items():
        assert client.get(f"/api/evaluation?start={s['start']}&end={s['end']}").status_code == 200
        assert s["summary"]["irriguard"]["released_mcm"] < s["summary"]["fixed"]["released_mcm"]
    assert len(d["ablation"]["2022"]) == 3 and len(d["efficiency"]["2022"]) == 3
    assert all(r["saving_pct"] > 0 for r in d["efficiency"]["2022"])


def test_planned_baseline():
    d = client.get("/api/evaluation?start=2022-10-15&end=2023-06-15&baseline=planned").json()["data"]
    assert "planned" in d["baseline"]
    assert d["summary"]["fixed"]["released_mcm"] < 3976


def test_rotation_baseline():
    d = client.get("/api/evaluation?start=2022-10-15&end=2023-06-15&baseline=rotation").json()["data"]
    assert "rotation" in d["baseline"] and d["soil_buffer_mm"] == 60.0
