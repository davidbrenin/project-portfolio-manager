"""Seed loading, idempotency and demo reset tests."""

from __future__ import annotations

import json
import os
import shutil
import sqlite3
import subprocess
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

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


def _copy_seed_dir(tmp_path: Path, seed_dir: Path) -> Path:
    destination = tmp_path / "seed-copy"
    shutil.copytree(seed_dir, destination)
    return destination


def test_reset_keeps_existing_data_when_seed_files_are_invalid(client, settings, seed_dir, tmp_path):
    client.patch("/projects/1", json={"name": "Edited Before Failed Reset"})
    invalid_seed = _copy_seed_dir(tmp_path, seed_dir)
    projects = json.loads((invalid_seed / "projects.json").read_text(encoding="utf-8"))
    projects[0]["deadline"] = "2026-01-01"
    (invalid_seed / "projects.json").write_text(json.dumps(projects), encoding="utf-8")

    connection = database.connect(settings.db_path)
    try:
        with pytest.raises(ValidationError):
            seed.reset_database(connection, invalid_seed)
        projects_after = repository.list_projects(connection)
        employees_after = repository.list_employees(connection)
        assignments_after = repository.list_assignments(connection)
    finally:
        connection.close()

    assert len(projects_after) == 5
    assert len(employees_after) == 5
    assert len(assignments_after) == 7
    assert projects_after[0]["name"] == "Edited Before Failed Reset"


def test_reset_rolls_back_deletes_when_seed_insert_fails(client, settings, seed_dir, tmp_path):
    client.patch("/projects/1", json={"name": "Edited Before Failed Reset", "progress": 90})
    client.post(
        "/employees",
        json={"name": "Temporary Hire", "role": "Intern", "weekly_capacity_hours": 20},
    )
    broken_seed = _copy_seed_dir(tmp_path, seed_dir)
    assignments = json.loads((broken_seed / "assignments.json").read_text(encoding="utf-8"))
    assignments[0]["project_id"] = 99
    (broken_seed / "assignments.json").write_text(json.dumps(assignments), encoding="utf-8")

    connection = database.connect(settings.db_path)
    try:
        with pytest.raises(sqlite3.IntegrityError):
            seed.reset_database(connection, broken_seed)
        projects_after = repository.list_projects(connection)
        employees_after = repository.list_employees(connection)
        assignments_after = repository.list_assignments(connection)
    finally:
        connection.close()

    assert len(projects_after) == 5
    assert projects_after[0]["name"] == "Edited Before Failed Reset"
    assert projects_after[0]["progress"] == 90
    assert len(employees_after) == 6
    assert {employee["name"] for employee in employees_after} >= {"Temporary Hire"}
    assert len(assignments_after) == 7


def test_seed_script_failure_keeps_existing_data(tmp_path, seed_dir):
    db_path = tmp_path / "script-failure.db"
    broken_seed = _copy_seed_dir(tmp_path, seed_dir)
    assignments = json.loads((broken_seed / "assignments.json").read_text(encoding="utf-8"))
    assignments[0]["project_id"] = 99
    (broken_seed / "assignments.json").write_text(json.dumps(assignments), encoding="utf-8")

    script = Path(__file__).resolve().parents[1] / "scripts" / "seed.py"
    environment = {
        **os.environ,
        "PORTFOLIO_DB_PATH": str(db_path),
        "PORTFOLIO_SEED_DIR": str(seed_dir),
    }
    seeded = subprocess.run(
        [sys.executable, str(script)], env=environment, capture_output=True, text=True, check=False
    )
    assert seeded.returncode == 0, seeded.stderr

    connection = database.connect(db_path)
    try:
        existing = repository.get_project(connection, 1)
        repository.update_project(
            connection, 1, {**existing, "name": "Edited Before Failed Reset"}
        )
        connection.commit()
    finally:
        connection.close()

    environment["PORTFOLIO_SEED_DIR"] = str(broken_seed)
    failed = subprocess.run(
        [sys.executable, str(script), "--reset"],
        env=environment,
        capture_output=True,
        text=True,
        check=False,
    )

    assert failed.returncode == 1
    assert "existing data kept" in failed.stderr

    connection = database.connect(db_path)
    try:
        projects_after = repository.list_projects(connection)
        assignments_after = repository.list_assignments(connection)
    finally:
        connection.close()

    assert len(projects_after) == 5
    assert projects_after[0]["name"] == "Edited Before Failed Reset"
    assert len(assignments_after) == 7


def test_startup_does_not_resurrect_deleted_seed_records(settings):
    with TestClient(create_app(settings)) as first_client:
        assert first_client.delete("/assignments/1").status_code == 204
        assert first_client.delete("/assignments/6").status_code == 204

    connection = database.connect(settings.db_path)
    try:
        with connection:
            connection.execute("DELETE FROM employees WHERE id = 5")
    finally:
        connection.close()

    with TestClient(create_app(settings)) as second_client:
        assignment_ids = [
            row["id"]
            for row in second_client.get(
                "/assignments", params={"week_start": "2027-01-11"}
            ).json()
        ]
        employee_ids = [row["id"] for row in second_client.get("/employees").json()]

    assert assignment_ids == [2, 3, 4, 5, 7]
    assert employee_ids == [1, 2, 3, 4]


def test_seeding_fills_an_emptied_table_only(settings, seed_dir):
    with TestClient(create_app(settings)) as client:
        for assignment_id in range(1, 8):
            assert client.delete(f"/assignments/{assignment_id}").status_code == 204

    connection = database.connect(settings.db_path)
    try:
        result = seed.seed_database(connection, seed_dir)
        assignments = repository.list_assignments(connection)
        projects = repository.list_projects(connection)
    finally:
        connection.close()

    assert result.inserted == {"projects": 0, "employees": 0, "assignments": 7}
    assert result.skipped == {"projects": 5, "employees": 5, "assignments": 0}
    assert len(assignments) == 7
    assert len(projects) == 5
