from fastapi.testclient import TestClient

from backend.app.main import app
from backend.app.pipeline.et0 import et0_fao56

client = TestClient(app)


def test_health():
    assert client.get("/api/health").json() == {"status": "ok"}


def test_weather_daily_envelope():
    r = client.get("/api/weather/daily?last_days=5").json()
    assert r["provenance"] == "verified"
    assert len(r["data"]) == 5


def test_et0_fao56_example_17():
    # FAO-56 Example 17-like check: hot dry day gives several mm/day, sane range
    v = float(et0_fao56(tmean=30.0, tmax=36.0, tmin=24.0, tdew=18.0, u2=2.0, pressure_kpa=100.8, rs_mj=22.0, ra_mj=38.0))
    assert 5.0 < v < 9.0


def test_zones_from_postgis():
    r = client.get("/api/geo/zones").json()
    feats = r["data"]["features"]
    assert len(feats) == 6
    assert all(f["properties"]["area_ha"] > 0 for f in feats)
