"""Irriguard API. Decision support only: it recommends releases, it never controls the dam.

Run:  backend/.venv/bin/uvicorn backend.app.main:app --reload --port 8000
"""
from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .data_store import manifest
from .envelope import envelope
from .routers import decision, geo, weather

app = FastAPI(title="Irriguard API", version="0.2.0", description="Daily release decision support for Ukai Reservoir (research prototype).")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"], allow_methods=["*"], allow_headers=["*"])
app.include_router(weather.router)
app.include_router(geo.router)
app.include_router(decision.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/meta/data")
def data_meta():
    return envelope(manifest(), "verified", "data/processed/manifest.json")
