"""Every API response uses the same envelope the frontend expects.

provenance is one of: verified (public measured/reanalysis data, or derived
from it), simulated (demo values), literature (published coefficients),
model (output of a model run in this system).
"""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Literal

Provenance = Literal["verified", "simulated", "literature", "model"]


def envelope(data: Any, provenance: Provenance, source: str, **extra: Any) -> dict:
    return {
        "data": data,
        "provenance": provenance,
        "source": source,
        "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        **extra,
    }
