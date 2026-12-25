"""Seed loading, idempotency and demo reset tests."""

from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

from fastapi.testclient import TestClient

from app import database
from app.config import Settings
from app.main import create_app
from app.models import repository
from app.services import seed


def _load_seed(seed_dir: Path, filename: str) -> list[dict]:
    return json.loads((seed_dir / filename).read_text(encoding="utf-8"))


def test_startup_loads_supplied_seed_records(client, seed_dir):
    assert client.get("/projects").json() == _load_seed(seed_dir, "projects.json")
    assert client.get("/employees").json() == _load_seed(seed_dir, "employees.json")


def test_startup_loads_assignments_including_overloaded_week(settings, seed_dir):
    with TestClient(create_app(settings)):
        pass

    connection = database.connect(settings.db_path)
    try:
        assignments = repository.list_assignments(connection)
        employees = repository.list_employees(connection)
    finally:
        connection.close()

    assert len(assignments) == len(_load_seed(seed_dir, "assignments.json"))
    overloaded_week = "2027-01-11"
    designer_hours = sum(
        assignment["hours"]
        for assignment in assignments
        if assignment["employee_id"] == 1 and assignment["week_start"] == overloaded_week
    )
    designer_capacity = next(
        employee["weekly_capacity_hours"] for employee in employees if employee["id"] == 1
    )
    assert designer_hours == 55
    assert designer_capacity == 40
    assert designer_hours > designer_capacity


def test_repeated_seeding_creates_no_duplicates_and_preserves_edits(client, settings, seed_dir):
    response = client.patch("/projects/1", json={"name": "Renamed Portal", "progress": 80})
    assert response.status_code == 200

    connection = database.connect(settings.db_path)
    try:
        first = seed.seed_database(connection, seed_dir)
        second = seed.seed_database(connection, seed_dir)
        projects = repository.list_projects(connection)
        employees = repository.list_employees(connection)
        assignments = repository.list_assignments(connection)
    finally:
        connection.close()

    assert first.inserted == {"projects": 0, "employees": 0, "assignments": 0}
    assert second.inserted == {"projects": 0, "employees": 0, "assignments": 0}
    assert first.skipped == {"projects": 5, "employees": 5, "assignments": 7}
    assert len(projects) == 5
    assert len(employees) == 5
    assert len(assignments) == 7
    assert projects[0]["name"] == "Renamed Portal"
    assert projects[0]["progress"] == 80


def test_seeding_empty_database_inserts_every_record(settings, seed_dir):
    settings_without_seed = Settings(
        db_path=settings.db_path,
        seed_dir=seed_dir,
        frontend_origin=settings.frontend_origin,
        auto_seed=False,
    )
    with TestClient(create_app(settings_without_seed)) as client:
        assert client.get("/projects").json() == []
        assert client.get("/employees").json() == []

    connection = database.connect(settings.db_path)
    try:
        result = seed.seed_database(connection, seed_dir)
        projects = repository.list_projects(connection)
        employees = repository.list_employees(connection)
        assignments = repository.list_assignments(connection)
    finally:
        connection.close()

    assert result.inserted == {"projects": 5, "employees": 5, "assignments": 7}
    assert result.skipped == {"projects": 0, "employees": 0, "assignments": 0}
    assert len(projects) == 5
    assert len(employees) == 5
    assert len(assignments) == 7


def test_reset_restores_seed_records(client, settings, seed_dir):
    client.patch("/projects/1", json={"name": "Renamed Portal", "budget_cents": 1})
    client.post(
        "/employees",
        json={"name": "Temporary Hire", "role": "Intern", "weekly_capacity_hours": 20},
    )

    connection = database.connect(settings.db_path)
    try:
        result = seed.reset_database(connection, seed_dir)
        projects = repository.list_projects(connection)
        employees = repository.list_employees(connection)
        assignments = repository.list_assignments(connection)
    finally:
        connection.close()

    assert result.inserted == {"projects": 5, "employees": 5, "assignments": 7}
    assert projects == _load_seed(seed_dir, "projects.json")
    assert employees == _load_seed(seed_dir, "employees.json")
    assert len(assignments) == 7


def test_seed_script_resets_demo_database(tmp_path, seed_dir):
    db_path = tmp_path / "script.db"
    environment = {
        **os.environ,
        "PORTFOLIO_DB_PATH": str(db_path),
        "PORTFOLIO_SEED_DIR": str(seed_dir),
    }
    script = Path(__file__).resolve().parents[1] / "scripts" / "seed.py"

    seed_run = subprocess.run(
        [sys.executable, str(script)], env=environment, capture_output=True, text=True, check=False
    )
    assert seed_run.returncode == 0, seed_run.stderr
    assert "projects=5" in seed_run.stdout

    connection = database.connect(db_path)
    try:
        existing = repository.get_project(connection, 1)
        repository.update_project(
            connection, 1, {**existing, "name": "Edited Before Reset"}
        )
        connection.commit()
    finally:
        connection.close()

    reset_run = subprocess.run(
        [sys.executable, str(script), "--reset"],
        env=environment,
        capture_output=True,
        text=True,
        check=False,
    )
    assert reset_run.returncode == 0, reset_run.stderr
    assert "projects=5" in reset_run.stdout

    connection = database.connect(db_path)
    try:
        projects = repository.list_projects(connection)
    finally:
        connection.close()
    assert projects == _load_seed(seed_dir, "projects.json")


def test_seed_script_reports_missing_seed_directory(tmp_path):
    environment = {
        **os.environ,
        "PORTFOLIO_DB_PATH": str(tmp_path / "missing.db"),
        "PORTFOLIO_SEED_DIR": str(tmp_path / "does-not-exist"),
    }
    script = Path(__file__).resolve().parents[1] / "scripts" / "seed.py"

    completed = subprocess.run(
        [sys.executable, str(script)], env=environment, capture_output=True, text=True, check=False
    )

    assert completed.returncode == 1
    assert "Seed directory not found" in completed.stderr
