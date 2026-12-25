"""SQLite connection handling and schema creation."""

from __future__ import annotations

import sqlite3
from pathlib import Path

SCHEMA = """
CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    budget_cents INTEGER NOT NULL CHECK (budget_cents >= 0),
    forecast_cost_cents INTEGER NOT NULL CHECK (forecast_cost_cents >= 0),
    start_date TEXT NOT NULL,
    deadline TEXT NOT NULL,
    priority TEXT NOT NULL CHECK (priority IN ('high', 'medium', 'low')),
    progress INTEGER NOT NULL CHECK (progress BETWEEN 0 AND 100)
);

CREATE TABLE IF NOT EXISTS employees (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    role TEXT NOT NULL,
    weekly_capacity_hours INTEGER NOT NULL CHECK (weekly_capacity_hours BETWEEN 1 AND 168)
);

CREATE TABLE IF NOT EXISTS assignments (
    id INTEGER PRIMARY KEY,
    project_id INTEGER NOT NULL REFERENCES projects (id),
    employee_id INTEGER NOT NULL REFERENCES employees (id),
    week_start TEXT NOT NULL,
    hours INTEGER NOT NULL CHECK (hours BETWEEN 1 AND 168)
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_assignments_employee_project_week
    ON assignments (employee_id, project_id, week_start);

CREATE TABLE IF NOT EXISTS app_metadata (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);
"""


def connect(db_path: Path | str) -> sqlite3.Connection:
    """Open a connection to the SQLite database, creating its directory if needed."""
    path = Path(db_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    # FastAPI runs sync dependencies and sync endpoints in a thread pool, so one
    # request's connection may be opened, used and closed on different worker
    # threads. Connections are request-scoped and never shared concurrently, which
    # makes cross-thread use safe.
    connection = sqlite3.connect(path, check_same_thread=False)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    connection.execute("PRAGMA busy_timeout = 5000")
    return connection


def init_schema(connection: sqlite3.Connection) -> None:
    connection.executescript(SCHEMA)
    connection.commit()
