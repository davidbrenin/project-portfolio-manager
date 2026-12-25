"""Seed loading, the initialization marker and the explicit demo reset."""

from __future__ import annotations

import json
import sqlite3
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import UTC, datetime
from pathlib import Path

from app.models import repository
from app.models.resources import AssignmentSeed
from app.models.schemas import EmployeeSeed, ProjectSeed

SEED_MARKER = "seed_initialized"


@dataclass
class SeedResult:
    inserted: dict[str, int] = field(default_factory=dict)
    skipped: dict[str, int] = field(default_factory=dict)

    def summary(self) -> str:
        inserted = ", ".join(f"{table}={count}" for table, count in self.inserted.items())
        skipped = ", ".join(f"{table}={count}" for table, count in self.skipped.items())
        return f"inserted [{inserted}] skipped existing [{skipped}]"


def _read_json(seed_dir: Path, filename: str) -> list[dict]:
    path = seed_dir / filename
    with path.open(encoding="utf-8") as handle:
        records = json.load(handle)
    if not isinstance(records, list):
        raise ValueError(f"{path} must contain a JSON array")
    return records


def read_scenario(seed_dir: Path) -> dict:
    path = seed_dir / "scenario.json"
    with path.open(encoding="utf-8") as handle:
        return json.load(handle)


def _seed_rows(
    connection: sqlite3.Connection,
    rows: list[tuple[dict, int]],
    insert: Callable[..., int | None],
) -> tuple[int, int]:
    inserted = skipped = 0
    for data, record_id in rows:
        if insert(connection, data, record_id) is None:
            skipped += 1
        else:
            inserted += 1
    return inserted, skipped


def _load_seed_rows(seed_dir: Path) -> dict[str, list[tuple[dict, int]]]:
    """Read and validate every seed file before any database change is attempted."""
    specs = (
        ("projects", "projects.json", ProjectSeed),
        ("employees", "employees.json", EmployeeSeed),
        ("assignments", "assignments.json", AssignmentSeed),
    )
    rows: dict[str, list[tuple[dict, int]]] = {}
    for table, filename, schema in specs:
        records: list[tuple[dict, int]] = []
        for raw in _read_json(seed_dir, filename):
            data = schema.model_validate(raw).model_dump(mode="json")
            record_id = data.pop("id")
            records.append((data, record_id))
        rows[table] = records
    return rows


def _insert_seed_rows(
    connection: sqlite3.Connection,
    rows: dict[str, list[tuple[dict, int]]],
) -> SeedResult:
    """Insert the seed records that are missing; existing rows are never modified."""
    result = SeedResult()
    for table, insert in (
        ("projects", repository.insert_project),
        ("employees", repository.insert_employee),
        ("assignments", repository.insert_assignment),
    ):
        result.inserted[table], result.skipped[table] = _seed_rows(connection, rows[table], insert)
    return result


def _mark_initialized(connection: sqlite3.Connection) -> None:
    repository.set_metadata(connection, SEED_MARKER, datetime.now(UTC).isoformat())


def seed_database(connection: sqlite3.Connection, seed_dir: Path) -> SeedResult:
    """Insert missing seed records without touching existing rows.

    Maintenance helper. Startup and the seed command use :func:`ensure_seeded`,
    which refuses to run on a database that was already initialized.
    """
    rows = _load_seed_rows(seed_dir)
    with connection:
        result = _insert_seed_rows(connection, rows)
    return result


def ensure_seeded(connection: sqlite3.Connection, seed_dir: Path) -> SeedResult | None:
    """Seed a database that the loader has never initialized.

    A persisted marker separates a new database from an existing one whose tables a
    manager emptied on purpose, so a restart never restores deleted records. The
    marker is written in the same transaction as the records. Databases created
    before the marker existed hold data but no marker; they are filled per record
    (only genuinely missing seed rows are added) and gain the marker then.

    Returns ``None`` when the database was already initialized.
    """
    if repository.get_metadata(connection, SEED_MARKER) is not None:
        return None
    rows = _load_seed_rows(seed_dir)
    with connection:
        result = _insert_seed_rows(connection, rows)
        _mark_initialized(connection)
    return result


def reset_database(connection: sqlite3.Connection, seed_dir: Path) -> SeedResult:
    """Delete all rows and restore the supplied seed records atomically.

    Seed files are validated before anything is deleted, and the deletes, the
    inserts and the initialization marker share one transaction. A failed
    restoration therefore rolls back to the data that existed before the reset.
    """
    rows = _load_seed_rows(seed_dir)
    with connection:
        connection.execute("DELETE FROM assignments")
        connection.execute("DELETE FROM projects")
        connection.execute("DELETE FROM employees")
        result = _insert_seed_rows(connection, rows)
        _mark_initialized(connection)
    return result
