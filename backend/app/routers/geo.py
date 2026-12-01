from fastapi import APIRouter

from ..data_store import zones_geojson
from ..envelope import envelope

router = APIRouter(prefix="/api/geo", tags=["geo"])


@router.get("/zones")
def zones():
    """Command-area zones from PostGIS. Prototype geometry, not official boundaries."""
    return envelope(zones_geojson(), "simulated", "data/geo/prototype_zones.geojson (prototype, not official)")
