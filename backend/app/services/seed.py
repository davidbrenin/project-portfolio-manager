"""Idempotent seed loading and explicit demo reset."""

from __future__ import annotations

import json
import sqlite3
from collections.abc import Callable
from dataclasses import dataclass, field
from pathlib import Path

from app.models import repository
from app.models.schemas import AssignmentSeed, EmployeeSeed, ProjectSeed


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


def seed_database(connection: sqlite3.Connection, seed_dir: Path) -> SeedResult:
    """Insert supplied seed records that are missing. Existing rows are never modified."""
    projects = [ProjectSeed.model_validate(record) for record in _read_json(seed_dir, "projects.json")]
    employees = [EmployeeSeed.model_validate(record) for record in _read_json(seed_dir, "employees.json")]
    assignments = [AssignmentSeed.model_validate(record) for record in _read_json(seed_dir, "assignments.json")]

    result = SeedResult()
    with connection:
        for table, records, insert in (
            ("projects", projects, repository.insert_project),
            ("employees", employees, repository.insert_employee),
            ("assignments", assignments, repository.insert_assignment),
        ):
            rows = []
            for record in records:
                data = record.model_dump(mode="json")
                record_id = data.pop("id")
                rows.append((data, record_id))
            result.inserted[table], result.skipped[table] = _seed_rows(connection, rows, insert)
    return result


def reset_database(connection: sqlite3.Connection, seed_dir: Path) -> SeedResult:
    """Delete all rows and restore the supplied seed records."""
    with connection:
        connection.execute("DELETE FROM assignments")
        connection.execute("DELETE FROM projects")
        connection.execute("DELETE FROM employees")
    return seed_database(connection, seed_dir)
