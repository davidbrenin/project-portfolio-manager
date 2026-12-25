"""Assignment routes: week filtering, validation, uniqueness, edits and removal."""

from __future__ import annotations

import sqlite3

import pytest
from fastapi.testclient import TestClient

from app import database
from app.main import create_app
from app.models import repository

WEEK = "2027-01-11"
NEXT_WEEK = "2027-01-18"


def assignment_body(**overrides) -> dict:
    return {"project_id": 2, "employee_id": 1, "week_start": NEXT_WEEK, "hours": 10, **overrides}


def test_lists_only_the_requested_week_ordered_by_id(client):
    response = client.get("/assignments", params={"week_start": WEEK})

    assert response.status_code == 200
    assignments = response.json()
    assert [assignment["id"] for assignment in assignments] == [1, 2, 3, 4, 5, 6, 7]
    assert {assignment["week_start"] for assignment in assignments} == {WEEK}
    assert assignments[1] == {
        "id": 2,
        "project_id": 3,
        "employee_id": 1,
        "week_start": WEEK,
        "hours": 25,
    }


def test_week_without_assignments_returns_empty_list(client):
    assert client.get("/assignments", params={"week_start": "2027-02-01"}).json() == []


def test_week_start_is_required_and_must_be_a_monday(client):
    missing = client.get("/assignments")
    tuesday = client.get("/assignments", params={"week_start": "2027-01-12"})
    malformed = client.get("/assignments", params={"week_start": "2027-02-30"})

    assert missing.status_code == 422
    assert missing.json()["detail"][0]["loc"] == ["query", "week_start"]
    assert tuesday.status_code == 422
    assert tuesday.json()["detail"][0]["loc"] == ["query", "week_start"]
    assert malformed.status_code == 422


def test_creates_assignment_and_returns_it(client):
    response = client.post("/assignments", json=assignment_body())

    assert response.status_code == 201
    created = response.json()
    assert created["id"] == 8
    assert created == {
        "id": 8,
        "project_id": 2,
        "employee_id": 1,
        "week_start": NEXT_WEEK,
        "hours": 10,
    }
    assert client.get("/assignments", params={"week_start": NEXT_WEEK}).json() == [created]


def test_created_assignment_survives_restart(settings):
    with TestClient(create_app(settings)) as first_client:
        created = first_client.post("/assignments", json=assignment_body()).json()
        first_client.patch(f"/assignments/{created['id']}", json={"hours": 33})

    with TestClient(create_app(settings)) as second_client:
        week = second_client.get("/assignments", params={"week_start": NEXT_WEEK}).json()
        assert [(row["id"], row["hours"]) for row in week] == [(created["id"], 33)]


def test_hours_above_capacity_are_allowed(client):
    response = client.post("/assignments", json=assignment_body(employee_id=5, hours=168))

    assert response.status_code == 201
    assert response.json()["hours"] == 168


def test_rejects_invalid_fields(client):
    cases = [
        assignment_body(hours=0),
        assignment_body(hours=169),
        assignment_body(hours=12.5),
        assignment_body(hours=None),
        assignment_body(hours="ten"),
        assignment_body(project_id=0),
        assignment_body(employee_id=-1),
        assignment_body(week_start="2027-01-12"),
        assignment_body(week_start="2027-02-30"),
        {key: value for key, value in assignment_body().items() if key != "hours"},
        assignment_body(id=42),
        assignment_body(extra="unknown"),
    ]

    for body in cases:
        response = client.post("/assignments", json=body)
        assert response.status_code == 422, body
        assert "detail" in response.json(), body


def test_rejects_unknown_project_and_employee(client):
    missing_project = client.post("/assignments", json=assignment_body(project_id=999))
    missing_employee = client.post("/assignments", json=assignment_body(employee_id=999))

    assert missing_project.status_code == 404
    assert missing_project.json() == {"detail": "Project not found"}
    assert missing_employee.status_code == 404
    assert missing_employee.json() == {"detail": "Employee not found"}


def test_rejects_duplicate_employee_project_week(client):
    duplicate = client.post("/assignments", json=assignment_body(project_id=1, employee_id=1, week_start=WEEK))

    assert duplicate.status_code == 409
    assert duplicate.json() == {
        "detail": "Employee is already assigned to this project for that week"
    }
    assert len(client.get("/assignments", params={"week_start": WEEK}).json()) == 7


def test_same_combination_is_allowed_in_another_week(client):
    response = client.post("/assignments", json=assignment_body(project_id=1, employee_id=1))

    assert response.status_code == 201
    assert response.json()["week_start"] == NEXT_WEEK


def test_database_enforces_unique_combination(db_path):
    connection = database.connect(db_path)
    try:
        database.init_schema(connection)
        row = {"project_id": 1, "employee_id": 1, "week_start": WEEK, "hours": 10}
        with connection:
            repository.insert_project(
                connection,
                {
                    "name": "Project",
                    "budget_cents": 1,
                    "forecast_cost_cents": 1,
                    "start_date": "2027-01-01",
                    "deadline": "2027-01-02",
                    "priority": "low",
                    "progress": 0,
                },
            )
            repository.insert_employee(
                connection, {"name": "Person", "role": "Role", "weekly_capacity_hours": 40}
            )
            repository.insert_assignment(connection, row)
        with connection:
            with pytest.raises(sqlite3.IntegrityError):
                repository.insert_assignment(connection, {**row, "hours": 20})
    finally:
        connection.close()


def test_database_enforces_hours_range(db_path):
    connection = database.connect(db_path)
    try:
        database.init_schema(connection)
        with connection:
            repository.insert_project(
                connection,
                {
                    "name": "Project",
                    "budget_cents": 1,
                    "forecast_cost_cents": 1,
                    "start_date": "2027-01-01",
                    "deadline": "2027-01-02",
                    "priority": "low",
                    "progress": 0,
                },
            )
            repository.insert_employee(
                connection, {"name": "Person", "role": "Role", "weekly_capacity_hours": 40}
            )
        for hours in (0, 169):
            with connection:
                with pytest.raises(sqlite3.IntegrityError):
                    repository.insert_assignment(
                        connection,
                        {"project_id": 1, "employee_id": 1, "week_start": WEEK, "hours": hours},
                    )
    finally:
        connection.close()


def test_patch_updates_hours_and_week(client):
    patched = client.patch("/assignments/2", json={"hours": 10})

    assert patched.status_code == 200
    assert patched.json()["hours"] == 10
    assert client.patch("/assignments/2", json={"week_start": NEXT_WEEK}).json()["week_start"] == NEXT_WEEK
    assert client.get("/assignments", params={"week_start": NEXT_WEEK}).json() == [
        {
            "id": 2,
            "project_id": 3,
            "employee_id": 1,
            "week_start": NEXT_WEEK,
            "hours": 10,
        }
    ]
    assert [row["id"] for row in client.get("/assignments", params={"week_start": WEEK}).json()] == [
        1,
        3,
        4,
        5,
        6,
        7,
    ]


def test_patch_allows_unchanged_values(client):
    response = client.patch("/assignments/1", json={"hours": 30, "project_id": 1})

    assert response.status_code == 200
    assert response.json() == {
        "id": 1,
        "project_id": 1,
        "employee_id": 1,
        "week_start": WEEK,
        "hours": 30,
    }


def test_patch_rejects_duplicate_combination(client):
    response = client.patch("/assignments/3", json={"employee_id": 1})

    assert response.status_code == 409
    assert client.get("/assignments", params={"week_start": WEEK}).json()[2]["employee_id"] == 3


def test_patch_rejects_invalid_bodies(client):
    assert client.patch("/assignments/1", json={}).status_code == 422
    assert client.patch("/assignments/1", json={"hours": None}).status_code == 422
    assert client.patch("/assignments/1", json={"id": 5}).status_code == 422
    assert client.patch("/assignments/1", json={"hours": 0}).status_code == 422
    assert client.patch("/assignments/1", json={"hours": 169}).status_code == 422
    assert client.patch("/assignments/1", json={"week_start": "2027-01-12"}).status_code == 422


def test_patch_rejects_unknown_references(client):
    assert client.patch("/assignments/1", json={"project_id": 999}).status_code == 404
    assert client.patch("/assignments/1", json={"employee_id": 999}).status_code == 404


def test_patch_and_delete_unknown_assignment_return_404(client):
    assert client.patch("/assignments/999", json={"hours": 5}).status_code == 404
    assert client.delete("/assignments/999").status_code == 404


def test_delete_removes_assignment_with_empty_body(client):
    response = client.delete("/assignments/4")

    assert response.status_code == 204
    assert response.content == b""
    assert [row["id"] for row in client.get("/assignments", params={"week_start": WEEK}).json()] == [
        1,
        2,
        3,
        5,
        6,
        7,
    ]
    assert client.delete("/assignments/4").status_code == 404


def test_deleted_assignment_stays_deleted_after_restart(settings):
    with TestClient(create_app(settings)) as first_client:
        assert first_client.delete("/assignments/1").status_code == 204

    with TestClient(create_app(settings)) as second_client:
        ids = [row["id"] for row in second_client.get("/assignments", params={"week_start": WEEK}).json()]
        assert ids == [2, 3, 4, 5, 6, 7]


def test_cors_preflight_allows_assignment_delete(client):
    response = client.options(
        "/assignments/1",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "DELETE",
        },
    )

    assert response.status_code == 200
    assert "DELETE" in response.headers["access-control-allow-methods"]
    assert response.headers["access-control-allow-origin"] == "http://localhost:3000"
