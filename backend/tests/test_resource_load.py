"""Weekly resource load: totals, breakdowns, overload boundaries and the demo flow."""

from __future__ import annotations

WEEK = "2027-01-11"
NEXT_WEEK = "2027-01-18"


def load_for(client, week: str = WEEK) -> dict:
    response = client.get("/resource-load", params={"week_start": week})
    assert response.status_code == 200
    return response.json()


def employee_entry(payload: dict, employee_id: int) -> dict:
    return next(
        employee for employee in payload["employees"] if employee["employee_id"] == employee_id
    )


def test_seed_week_reports_documented_totals(client):
    payload = load_for(client)

    assert payload["week_start"] == WEEK
    alex = employee_entry(payload, 1)
    assert alex == {
        "employee_id": 1,
        "name": "Alex Morgan",
        "role": "Designer",
        "capacity_hours": 40,
        "assigned_hours": 55,
        "overload_hours": 15,
        "available_hours": 0,
        "assignments": [
            {"assignment_id": 1, "project_id": 1, "project_name": "Customer Portal", "hours": 30},
            {"assignment_id": 2, "project_id": 3, "project_name": "Mobile Platform", "hours": 25},
        ],
    }


def test_all_employees_are_returned_in_id_order(client):
    payload = load_for(client)

    assert [employee["employee_id"] for employee in payload["employees"]] == [1, 2, 3, 4, 5]
    assert [employee["name"] for employee in payload["employees"]] == [
        "Alex Morgan",
        "Sarah Chen",
        "Daniel Brooks",
        "Maya Patel",
        "James Reed",
    ]


def test_capacity_boundaries_below_at_and_above(client):
    payload = load_for(client)

    below = employee_entry(payload, 3)
    at = employee_entry(payload, 2)
    above = employee_entry(payload, 1)

    assert (below["assigned_hours"], below["overload_hours"], below["available_hours"]) == (30, 0, 10)
    assert (at["assigned_hours"], at["overload_hours"], at["available_hours"]) == (40, 0, 0)
    assert (above["assigned_hours"], above["overload_hours"], above["available_hours"]) == (55, 15, 0)


def test_employee_without_assignments_has_zero_totals(client):
    created = client.post(
        "/employees",
        json={"name": "New Hire", "role": "Analyst", "weekly_capacity_hours": 32},
    ).json()

    entry = employee_entry(load_for(client), created["id"])

    assert entry["assigned_hours"] == 0
    assert entry["overload_hours"] == 0
    assert entry["available_hours"] == 32
    assert entry["assignments"] == []


def test_other_weeks_report_no_assigned_hours(client):
    payload = load_for(client, NEXT_WEEK)

    assert payload["week_start"] == NEXT_WEEK
    assert len(payload["employees"]) == 5
    assert all(
        employee["assigned_hours"] == 0
        and employee["overload_hours"] == 0
        and employee["available_hours"] == employee["capacity_hours"]
        and employee["assignments"] == []
        for employee in payload["employees"]
    )


def test_demo_reducing_mobile_platform_clears_the_overload(client):
    assert client.patch("/assignments/2", json={"hours": 10}).status_code == 200

    alex = employee_entry(load_for(client), 1)

    assert alex["assigned_hours"] == 40
    assert alex["overload_hours"] == 0
    assert alex["available_hours"] == 0
    assert [(row["project_name"], row["hours"]) for row in alex["assignments"]] == [
        ("Customer Portal", 30),
        ("Mobile Platform", 10),
    ]


def test_new_assignment_appears_in_load_and_removal_clears_it(client):
    created = client.post(
        "/assignments",
        json={"project_id": 2, "employee_id": 3, "week_start": NEXT_WEEK, "hours": 12},
    ).json()

    daniel = employee_entry(load_for(client, NEXT_WEEK), 3)
    assert daniel["assigned_hours"] == 12
    assert daniel["assignments"] == [
        {
            "assignment_id": created["id"],
            "project_id": 2,
            "project_name": "Sales Analytics",
            "hours": 12,
        }
    ]

    assert client.delete(f"/assignments/{created['id']}").status_code == 204

    daniel = employee_entry(load_for(client, NEXT_WEEK), 3)
    assert daniel["assigned_hours"] == 0
    assert daniel["assignments"] == []


def test_assignments_are_ordered_by_id_within_an_employee(client):
    client.post(
        "/assignments",
        json={"project_id": 4, "employee_id": 1, "week_start": NEXT_WEEK, "hours": 6},
    )
    client.post(
        "/assignments",
        json={"project_id": 5, "employee_id": 1, "week_start": NEXT_WEEK, "hours": 4},
    )

    alex = employee_entry(load_for(client, NEXT_WEEK), 1)

    assert [row["assignment_id"] for row in alex["assignments"]] == [8, 9]
    assert alex["assigned_hours"] == 10


def test_week_start_is_required_and_must_be_a_monday(client):
    missing = client.get("/resource-load")
    tuesday = client.get("/resource-load", params={"week_start": "2027-01-12"})

    assert missing.status_code == 422
    assert missing.json()["detail"][0]["loc"] == ["query", "week_start"]
    assert tuesday.status_code == 422
    assert tuesday.json()["detail"][0]["loc"] == ["query", "week_start"]


def test_totals_survive_restart(settings):
    from fastapi.testclient import TestClient

    from app.main import create_app

    with TestClient(create_app(settings)) as first_client:
        assert first_client.patch("/assignments/2", json={"hours": 10}).status_code == 200

    with TestClient(create_app(settings)) as second_client:
        alex = employee_entry(load_for(second_client), 1)
        assert alex["assigned_hours"] == 40
        assert alex["overload_hours"] == 0
