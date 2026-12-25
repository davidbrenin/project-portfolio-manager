"""Weekly capacity calculations and load assembly, tested without HTTP."""

from __future__ import annotations

from datetime import date

from app.services import capacity

EMPLOYEES = [
    {"id": 1, "name": "Alex Morgan", "role": "Designer", "weekly_capacity_hours": 40},
    {"id": 2, "name": "Sarah Chen", "role": "Backend Engineer", "weekly_capacity_hours": 40},
]


def test_totals_below_capacity_report_available_hours():
    totals = capacity.weekly_totals(40, 30)
    assert (totals.assigned_hours, totals.overload_hours, totals.available_hours) == (30, 0, 10)


def test_totals_at_capacity_report_no_overload_and_no_availability():
    totals = capacity.weekly_totals(40, 40)
    assert (totals.assigned_hours, totals.overload_hours, totals.available_hours) == (40, 0, 0)


def test_totals_above_capacity_report_overload_and_no_availability():
    totals = capacity.weekly_totals(40, 55)
    assert (totals.assigned_hours, totals.overload_hours, totals.available_hours) == (55, 15, 0)


def test_totals_for_zero_allocation_report_full_capacity():
    totals = capacity.weekly_totals(35, 0)
    assert (totals.assigned_hours, totals.overload_hours, totals.available_hours) == (0, 0, 35)


def test_build_weekly_load_groups_assignments_and_keeps_zero_rows():
    assignments = [
        {
            "id": 1,
            "project_id": 1,
            "employee_id": 1,
            "week_start": "2027-01-11",
            "hours": 55,
            "project_name": "Customer Portal",
        },
        {
            "id": 2,
            "project_id": 3,
            "employee_id": 1,
            "week_start": "2027-01-11",
            "hours": 5,
            "project_name": "Mobile Platform",
        },
    ]

    load = capacity.build_weekly_load(date(2027, 1, 11), EMPLOYEES, assignments)

    assert load["week_start"] == date(2027, 1, 11)
    alex, sarah = load["employees"]
    assert alex["assigned_hours"] == 60
    assert alex["overload_hours"] == 20
    assert alex["available_hours"] == 0
    assert [row["project_name"] for row in alex["assignments"]] == [
        "Customer Portal",
        "Mobile Platform",
    ]
    assert sarah["assigned_hours"] == 0
    assert sarah["overload_hours"] == 0
    assert sarah["available_hours"] == 40
    assert sarah["assignments"] == []


def test_build_weekly_load_with_no_assignments_returns_every_employee():
    load = capacity.build_weekly_load(date(2027, 3, 1), EMPLOYEES, [])

    assert [employee["employee_id"] for employee in load["employees"]] == [1, 2]
    assert all(
        employee["assignments"] == []
        and employee["assigned_hours"] == 0
        and employee["overload_hours"] == 0
        and employee["available_hours"] == employee["capacity_hours"]
        for employee in load["employees"]
    )
