from __future__ import annotations

import os

import psycopg

DATABASE_URL = os.environ.get("DATABASE_URL", "postgresql:///irriguard")


def connect() -> psycopg.Connection:
    return psycopg.connect(DATABASE_URL)
