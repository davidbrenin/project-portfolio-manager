"""Employee route tests: listing, reading, creation, patching and validation."""

from __future__ import annotations

import pytest

VALID_EMPLOYEE = {
    "name": "Priya Nair",
    "role": "QA Engineer",
    "weekly_capacity_hours": 32,
}


def create_employee(client, **overrides):
    return client.post("/employees", json={**VALID_EMPLOYEE, **overrides})


def test_list_returns_seed_employees_ordered_by_id(client):
    response = client.get("/employees")

    assert response.status_code == 200
    employees = response.json()
    assert [employee["id"] for employee in employees] == [1, 2, 3, 4, 5]
    assert employees[0] == {
        "id": 1,
        "name": "Alex Morgan",
        "role": "Designer",
        "weekly_capacity_hours": 40,
    }


def test_get_employee_returns_record(client):
    response = client.get("/employees/4")

    assert response.status_code == 200
    assert response.json()["weekly_capacity_hours"] == 35


def test_get_unknown_employee_returns_404(client):
    response = client.get("/employees/999")

    assert response.status_code == 404
    assert response.json()["detail"] == "Employee not found"


def test_create_employee_returns_created_record(client):
    response = create_employee(client, name="  Priya Nair  ", role=" QA Engineer ")

    assert response.status_code == 201
    created = response.json()
    assert created["id"] == 6
    assert created["name"] == "Priya Nair"
    assert created["role"] == "QA Engineer"
    assert client.get("/employees/6").json() == created
    assert len(client.get("/employees").json()) == 6


@pytest.mark.parametrize(
    "capacity", [1, 40, 168], ids=["minimum", "typical", "maximum"]
)
def test_create_employee_accepts_capacity_bounds(client, capacity):
    response = create_employee(client, weekly_capacity_hours=capacity)

    assert response.status_code == 201
    assert response.json()["weekly_capacity_hours"] == capacity


@pytest.mark.parametrize(
    "payload",
    [
        {**VALID_EMPLOYEE, "weekly_capacity_hours": 0},
        {**VALID_EMPLOYEE, "weekly_capacity_hours": 169},
        {**VALID_EMPLOYEE, "weekly_capacity_hours": -8},
        {**VALID_EMPLOYEE, "weekly_capacity_hours": 40.5},
        {**VALID_EMPLOYEE, "name": "  "},
        {**VALID_EMPLOYEE, "role": "   "},
        {key: value for key, value in VALID_EMPLOYEE.items() if key != "role"},
        {**VALID_EMPLOYEE, "unexpected": "value"},
        {**VALID_EMPLOYEE, "id": 42},
    ],
    ids=[
        "capacity-zero",
        "capacity-too-high",
        "capacity-negative",
        "capacity-fractional",
        "blank-name",
        "blank-role",
        "missing-role",
        "unknown-field",
        "client-supplied-id",
    ],
)
def test_create_employee_rejects_invalid_payloads(client, payload):
    response = client.post("/employees", json=payload)

    assert response.status_code == 422
    assert "detail" in response.json()
    assert len(client.get("/employees").json()) == 5


def test_patch_employee_updates_only_provided_fields(client):
    response = client.patch("/employees/2", json={"weekly_capacity_hours": 30})

    assert response.status_code == 200
    updated = response.json()
    assert updated["weekly_capacity_hours"] == 30
    assert updated["name"] == "Sarah Chen"
    assert updated["role"] == "Backend Engineer"


@pytest.mark.parametrize(
    "payload",
    [
        {},
        {"name": None},
        {"weekly_capacity_hours": 0},
        {"weekly_capacity_hours": 200},
        {"role": "  "},
        {"unknown_field": "value"},
    ],
    ids=[
        "empty-body",
        "null-name",
        "capacity-zero",
        "capacity-too-high",
        "blank-role",
        "unknown-field",
    ],
)
def test_patch_employee_rejects_invalid_payloads_and_keeps_record(client, payload):
    before = client.get("/employees/2").json()

    response = client.patch("/employees/2", json=payload)

    assert response.status_code == 422
    assert client.get("/employees/2").json() == before


def test_patch_unknown_employee_returns_404(client):
    response = client.patch("/employees/999", json={"weekly_capacity_hours": 20})

    assert response.status_code == 404
    assert response.json()["detail"] == "Employee not found"
