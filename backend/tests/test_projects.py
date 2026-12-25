"""Project route tests: listing, reading, creation, patching and validation."""

from __future__ import annotations

import pytest

VALID_PROJECT = {
    "name": "Warehouse Automation",
    "budget_cents": 2500000,
    "forecast_cost_cents": 2400000,
    "start_date": "2027-02-01",
    "deadline": "2027-03-15",
    "priority": "medium",
    "progress": 10,
}


def create_project(client, **overrides):
    return client.post("/projects", json={**VALID_PROJECT, **overrides})


def test_list_returns_seed_projects_ordered_by_id(client):
    response = client.get("/projects")

    assert response.status_code == 200
    projects = response.json()
    assert [project["id"] for project in projects] == [1, 2, 3, 4, 5]
    assert projects[0] == {
        "id": 1,
        "name": "Customer Portal",
        "budget_cents": 4500000,
        "forecast_cost_cents": 4200000,
        "start_date": "2026-12-14",
        "deadline": "2027-01-22",
        "priority": "high",
        "progress": 65,
    }


def test_get_project_returns_record(client):
    response = client.get("/projects/3")

    assert response.status_code == 200
    assert response.json()["name"] == "Mobile Platform"


def test_get_unknown_project_returns_404(client):
    response = client.get("/projects/999")

    assert response.status_code == 404
    assert response.json()["detail"] == "Project not found"


def test_create_project_returns_created_record(client):
    response = create_project(client, name="  Warehouse Automation  ")

    assert response.status_code == 201
    created = response.json()
    assert created["id"] == 6
    assert created["name"] == "Warehouse Automation"
    assert created["budget_cents"] == 2500000
    assert client.get("/projects/6").json() == created
    assert len(client.get("/projects").json()) == 6


@pytest.mark.parametrize(
    "payload",
    [
        {**VALID_PROJECT, "budget_cents": -1},
        {**VALID_PROJECT, "forecast_cost_cents": -100},
        {**VALID_PROJECT, "budget_cents": 100.5},
        {**VALID_PROJECT, "start_date": "2027-02-30"},
        {**VALID_PROJECT, "start_date": "2027-04-01", "deadline": "2027-03-01"},
        {**VALID_PROJECT, "progress": -1},
        {**VALID_PROJECT, "progress": 101},
        {**VALID_PROJECT, "priority": "urgent"},
        {**VALID_PROJECT, "name": "   "},
        {**VALID_PROJECT, "name": ""},
        {key: value for key, value in VALID_PROJECT.items() if key != "name"},
        {**VALID_PROJECT, "unexpected": True},
        {**VALID_PROJECT, "id": 99},
    ],
    ids=[
        "negative-budget",
        "negative-forecast",
        "fractional-budget",
        "invalid-date",
        "deadline-before-start",
        "progress-too-low",
        "progress-too-high",
        "invalid-priority",
        "blank-name",
        "empty-name",
        "missing-name",
        "unknown-field",
        "client-supplied-id",
    ],
)
def test_create_project_rejects_invalid_payloads(client, payload):
    response = client.post("/projects", json=payload)

    assert response.status_code == 422
    assert "detail" in response.json()
    assert len(client.get("/projects").json()) == 5


def test_create_project_allows_same_day_deadline(client):
    response = create_project(client, start_date="2027-05-01", deadline="2027-05-01")

    assert response.status_code == 201


def test_patch_project_updates_only_provided_fields(client):
    response = client.patch("/projects/1", json={"progress": 70, "name": "  Customer Portal v2 "})

    assert response.status_code == 200
    updated = response.json()
    assert updated["name"] == "Customer Portal v2"
    assert updated["progress"] == 70
    assert updated["budget_cents"] == 4500000
    assert updated["deadline"] == "2027-01-22"
    assert client.get("/projects/1").json() == updated


@pytest.mark.parametrize(
    "payload",
    [
        {},
        {"name": None},
        {"budget_cents": None},
        {"budget_cents": -5},
        {"progress": 120},
        {"priority": "critical"},
        {"unknown_field": 1},
        {"deadline": "2026-12-01"},
        {"start_date": "2027-02-01"},
        {"name": "  "},
        {"start_date": "not-a-date"},
    ],
    ids=[
        "empty-body",
        "null-name",
        "null-budget",
        "negative-budget",
        "progress-too-high",
        "invalid-priority",
        "unknown-field",
        "deadline-before-existing-start",
        "start-after-existing-deadline",
        "blank-name",
        "invalid-date",
    ],
)
def test_patch_project_rejects_invalid_payloads_and_keeps_record(client, payload):
    before = client.get("/projects/1").json()

    response = client.patch("/projects/1", json=payload)

    assert response.status_code == 422
    assert "detail" in response.json()
    assert client.get("/projects/1").json() == before


def test_patch_project_validates_merged_record(client):
    response = client.patch(
        "/projects/2",
        json={"start_date": "2027-01-01", "deadline": "2027-01-15"},
    )

    assert response.status_code == 200
    assert response.json()["start_date"] == "2027-01-01"
    assert response.json()["deadline"] == "2027-01-15"


def test_patch_unknown_project_returns_404(client):
    response = client.patch("/projects/999", json={"progress": 10})

    assert response.status_code == 404
    assert response.json()["detail"] == "Project not found"
