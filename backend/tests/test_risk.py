"""Pure portfolio risk calculations, tested without HTTP."""

from __future__ import annotations

from datetime import date

import pytest

from app.services import risk

PROJECT = {
    "id": 3,
    "name": "Mobile Platform",
    "priority": "high",
    "budget_cents": 6000000,
    "forecast_cost_cents": 6800000,
    "start_date": "2027-01-04",
    "deadline": "2027-03-12",
    "progress": 30,
}


def test_week_start_for_returns_the_containing_monday():
    assert risk.week_start_for(date(2027, 1, 11)) == date(2027, 1, 11)
    assert risk.week_start_for(date(2027, 1, 13)) == date(2027, 1, 11)
    assert risk.week_start_for(date(2027, 1, 17)) == date(2027, 1, 11)
    assert risk.week_start_for(date(2027, 1, 18)) == date(2027, 1, 18)


def test_budget_variance_is_forecast_minus_budget():
    assert risk.budget_variance_cents({"budget_cents": 1000, "forecast_cost_cents": 1400}) == 400
    assert risk.budget_variance_cents({"budget_cents": 1000, "forecast_cost_cents": 1000}) == 0
    assert risk.budget_variance_cents({"budget_cents": 1000, "forecast_cost_cents": 600}) == -400
    assert risk.budget_variance_cents({"budget_cents": 0, "forecast_cost_cents": 1}) == 1


@pytest.mark.parametrize(
    ("as_of", "expected"),
    [
        (date(2027, 1, 3), 0),  # before the start
        (date(2027, 1, 4), 0),  # on the start
        (date(2027, 1, 11), 10),  # 7 of 67 elapsed days
        (date(2027, 2, 7), 50),  # midpoint
        (date(2027, 3, 12), 100),  # on the deadline
        (date(2027, 4, 1), 100),  # after the deadline
    ],
)
def test_expected_progress_uses_elapsed_over_total_days(as_of: date, expected: int):
    assert risk.expected_progress(date(2027, 1, 4), date(2027, 3, 12), as_of) == expected


def test_expected_progress_floors_the_percentage():
    # 100 * 1 / 33 = 3.03 and 100 * 2 / 33 = 6.06, both floored.
    assert risk.expected_progress(date(2027, 1, 1), date(2027, 2, 3), date(2027, 1, 2)) == 3
    assert risk.expected_progress(date(2027, 1, 1), date(2027, 2, 3), date(2027, 1, 3)) == 6


def test_expected_progress_for_a_single_day_project():
    day = date(2027, 1, 11)
    assert risk.expected_progress(day, day, date(2027, 1, 10)) == 0
    assert risk.expected_progress(day, day, day) == 100
    assert risk.expected_progress(day, day, date(2027, 1, 12)) == 100


def test_expected_progress_is_clamped_between_zero_and_hundred():
    assert risk.expected_progress(date(2027, 1, 1), date(2027, 1, 2), date(2026, 1, 1)) == 0
    assert risk.expected_progress(date(2027, 1, 1), date(2027, 1, 2), date(2028, 1, 1)) == 100


def test_schedule_gap_is_expected_minus_actual():
    assert risk.schedule_gap(10, 30) == -20
    assert risk.schedule_gap(71, 65) == 6
    assert risk.schedule_gap(100, 40) == 60


def test_severity_high_for_budget_and_overdue_medium_for_other_flags():
    assert risk.severity_for([]) == "none"
    assert risk.severity_for([{"code": "budget_overrun"}]) == "high"
    assert risk.severity_for([{"code": "overdue"}]) == "high"
    assert risk.severity_for([{"code": "schedule_lag"}]) == "medium"
    assert risk.severity_for([{"code": "resource_overload"}]) == "medium"


def test_overloads_are_attributed_to_every_project_of_an_overloaded_employee():
    load = {
        "week_start": date(2027, 1, 11),
        "employees": [
            {
                "employee_id": 1,
                "name": "Alex Morgan",
                "capacity_hours": 40,
                "assigned_hours": 55,
                "overload_hours": 15,
                "available_hours": 0,
                "assignments": [
                    {"assignment_id": 1, "project_id": 1, "project_name": "Customer Portal", "hours": 30},
                    {"assignment_id": 2, "project_id": 3, "project_name": "Mobile Platform", "hours": 25},
                ],
            },
            {
                "employee_id": 2,
                "name": "Sarah Chen",
                "capacity_hours": 40,
                "assigned_hours": 40,
                "overload_hours": 0,
                "available_hours": 0,
                "assignments": [
                    {"assignment_id": 7, "project_id": 3, "project_name": "Mobile Platform", "hours": 40},
                ],
            },
        ],
    }

    assert risk.overloads_by_project(load) == {
        1: [(1, "Alex Morgan", 15)],
        3: [(1, "Alex Morgan", 15)],
    }


def test_project_risk_orders_budget_schedule_then_resource_flags():
    project = {**PROJECT, "start_date": "2027-01-01", "deadline": "2027-01-05", "progress": 10}
    overloads = {3: [(2, "Sarah Chen", 4), (1, "Alex Morgan", 15)]}

    result = risk.project_risk(project, date(2027, 1, 11), overloads)

    assert [flag["code"] for flag in result["risks"]] == [
        "budget_overrun",
        "overdue",
        "resource_overload",
        "resource_overload",
    ]
    assert result["risks"][2]["detail"] == "Alex Morgan is 15 hours over capacity in this week."
    assert result["risks"][3]["detail"] == "Sarah Chen is 4 hours over capacity in this week."
    assert result["severity"] == "high"
    assert result["expected_progress"] == 100
    assert result["schedule_gap"] == 90


def test_project_risk_without_flags_reports_none_and_empty_risks():
    project = {
        "id": 9,
        "name": "Quiet Project",
        "priority": "low",
        "budget_cents": 100,
        "forecast_cost_cents": 90,
        "start_date": "2027-01-01",
        "deadline": "2027-01-21",
        "progress": 50,
    }

    result = risk.project_risk(project, date(2027, 1, 11), {})

    assert result["risks"] == []
    assert result["severity"] == "none"
    assert result["budget_variance_cents"] == -10
    assert result["expected_progress"] == 50
    assert result["schedule_gap"] == 0


def test_build_portfolio_risk_with_no_records_is_empty():
    result = risk.build_portfolio_risk(date(2027, 1, 13), [], [], [])

    assert result == {
        "as_of": date(2027, 1, 13),
        "week_start": date(2027, 1, 11),
        "projects": [],
    }
