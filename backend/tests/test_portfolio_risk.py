"""Portfolio risk endpoint: demo values, boundaries, week selection and attribution."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app

REPORT_DATE = "2027-01-11"

PROJECT_BASE = {
    "name": "Boundary Project",
    "budget_cents": 1000,
    "forecast_cost_cents": 900,
    "start_date": "2027-01-01",
    "deadline": "2027-01-21",
    "priority": "medium",
    "progress": 50,
}


def report(client, as_of: str = REPORT_DATE) -> dict:
    response = client.get("/portfolio-risk", params={"as_of": as_of})
    assert response.status_code == 200, response.text
    return response.json()


def entry(payload: dict, project_id: int) -> dict:
    return next(project for project in payload["projects"] if project["id"] == project_id)


def codes(project: dict) -> list[str]:
    return [flag["code"] for flag in project["risks"]]


def create_project(client, **overrides) -> dict:
    response = client.post("/projects", json={**PROJECT_BASE, **overrides})
    assert response.status_code == 201, response.text
    return response.json()


def test_seed_reference_date_reports_the_documented_portfolio(client):
    payload = report(client)

    assert payload["as_of"] == REPORT_DATE
    assert payload["week_start"] == REPORT_DATE
    assert [(p["id"], p["name"], p["severity"]) for p in payload["projects"]] == [
        (1, "Customer Portal", "medium"),
        (2, "Sales Analytics", "none"),
        (3, "Mobile Platform", "high"),
        (4, "Inventory System", "none"),
        (5, "Reporting Upgrade", "none"),
    ]
    assert entry(payload, 3) == {
        "id": 3,
        "name": "Mobile Platform",
        "priority": "high",
        "budget_cents": 6000000,
        "forecast_cost_cents": 6800000,
        "budget_variance_cents": 800000,
        "start_date": "2027-01-04",
        "deadline": "2027-03-12",
        "progress": 30,
        "expected_progress": 10,
        "schedule_gap": -20,
        "severity": "high",
        "risks": [
            {"code": "budget_overrun", "detail": "Forecast exceeds budget by 800000 cents."},
            {
                "code": "resource_overload",
                "detail": "Alex Morgan is 15 hours over capacity in this week.",
            },
        ],
    }
    assert entry(payload, 1)["risks"] == [
        {
            "code": "resource_overload",
            "detail": "Alex Morgan is 15 hours over capacity in this week.",
        }
    ]
    assert entry(payload, 4)["expected_progress"] == 89
    assert entry(payload, 4)["schedule_gap"] == 4
    assert entry(payload, 4)["risks"] == []


def test_validation_requires_an_iso_date(client):
    missing = client.get("/portfolio-risk")
    impossible = client.get("/portfolio-risk", params={"as_of": "2027-02-30"})
    malformed = client.get("/portfolio-risk", params={"as_of": "tomorrow"})

    assert missing.status_code == 422
    assert missing.json()["detail"][0]["loc"] == ["query", "as_of"]
    assert impossible.status_code == 422
    assert impossible.json()["detail"][0]["loc"] == ["query", "as_of"]
    assert malformed.status_code == 422
    assert malformed.json()["detail"][0]["loc"] == ["query", "as_of"]


def test_week_start_follows_the_reference_date_and_staffing_flags_follow_it(client):
    monday = report(client, "2027-01-11")
    wednesday = report(client, "2027-01-13")
    next_week = report(client, "2027-01-18")

    assert wednesday["week_start"] == "2027-01-11"
    overload = [
        flag for flag in entry(wednesday, 3)["risks"] if flag["code"] == "resource_overload"
    ]
    assert overload == [
        flag for flag in entry(monday, 3)["risks"] if flag["code"] == "resource_overload"
    ]
    assert entry(wednesday, 1)["expected_progress"] > entry(monday, 1)["expected_progress"]

    assert next_week["week_start"] == "2027-01-18"
    assert next_week["as_of"] == "2027-01-18"
    assert all("resource_overload" not in codes(project) for project in next_week["projects"])


def test_budget_boundaries(client):
    at_budget = create_project(client, name="At Budget", budget_cents=1000, forecast_cost_cents=1000)
    over_by_one = create_project(client, name="Over By One", budget_cents=1000, forecast_cost_cents=1001)
    zero_both = create_project(client, name="Zero Both", budget_cents=0, forecast_cost_cents=0)
    zero_budget = create_project(client, name="Zero Budget", budget_cents=0, forecast_cost_cents=500)
    under = create_project(client, name="Under Budget", budget_cents=1000, forecast_cost_cents=999)

    payload = report(client)

    assert entry(payload, at_budget["id"])["budget_variance_cents"] == 0
    assert codes(entry(payload, at_budget["id"])) == []
    assert entry(payload, over_by_one["id"])["budget_variance_cents"] == 1
    assert entry(payload, over_by_one["id"])["risks"] == [
        {"code": "budget_overrun", "detail": "Forecast exceeds budget by 1 cents."}
    ]
    assert entry(payload, zero_both["id"])["budget_variance_cents"] == 0
    assert codes(entry(payload, zero_both["id"])) == []
    assert entry(payload, zero_budget["id"])["budget_variance_cents"] == 500
    assert codes(entry(payload, zero_budget["id"])) == ["budget_overrun"]
    assert entry(payload, zero_budget["id"])["severity"] == "high"
    assert codes(entry(payload, under["id"])) == []
    assert entry(payload, under["id"])["budget_variance_cents"] == -1


def test_single_day_project_uses_binary_expected_progress(client):
    project = create_project(
        client,
        name="One Day",
        budget_cents=500,
        forecast_cost_cents=400,
        start_date="2027-01-11",
        deadline="2027-01-11",
        progress=0,
    )
    project_id = project["id"]

    before = entry(report(client, "2027-01-10"), project_id)
    on_the_day = entry(report(client, "2027-01-11"), project_id)
    after = entry(report(client, "2027-01-12"), project_id)

    assert (before["expected_progress"], before["schedule_gap"], before["risks"]) == (0, 0, [])
    assert on_the_day["expected_progress"] == 100
    assert codes(on_the_day) == ["schedule_lag"]
    assert on_the_day["severity"] == "medium"
    assert after["expected_progress"] == 100
    assert codes(after) == ["overdue"]
    assert after["severity"] == "high"
    assert after["risks"][0]["detail"] == (
        "Deadline 2027-01-11 passed 1 day ago with progress at 0%."
    )


def test_schedule_lag_starts_at_a_gap_of_ten_points(client):
    lagging = create_project(client, name="Ten Point Gap", progress=40)
    one_point_better = create_project(client, name="Nine Point Gap", progress=41)
    finished = create_project(client, name="Finished Early", progress=100)

    payload = report(client)

    assert entry(payload, lagging["id"])["expected_progress"] == 50
    assert entry(payload, lagging["id"])["schedule_gap"] == 10
    assert codes(entry(payload, lagging["id"])) == ["schedule_lag"]
    assert entry(payload, lagging["id"])["risks"][0]["detail"] == (
        "Expected progress 50% but actual progress is 40%."
    )
    assert entry(payload, lagging["id"])["severity"] == "medium"
    assert entry(payload, one_point_better["id"])["schedule_gap"] == 9
    assert codes(entry(payload, one_point_better["id"])) == []
    assert codes(entry(payload, finished["id"])) == []


def test_overdue_replaces_schedule_lag_after_the_deadline(client):
    late = create_project(
        client,
        name="Late Delivery",
        start_date="2026-12-28",
        deadline="2027-01-04",
        progress=50,
    )
    completed = create_project(
        client,
        name="Completed Late",
        start_date="2026-12-28",
        deadline="2027-01-04",
        progress=100,
    )

    payload = report(client)

    late_entry = entry(payload, late["id"])
    assert late_entry["expected_progress"] == 100
    assert late_entry["schedule_gap"] == 50
    assert codes(late_entry) == ["overdue"]
    assert late_entry["severity"] == "high"
    assert late_entry["risks"][0]["detail"] == (
        "Deadline 2027-01-04 passed 7 days ago with progress at 50%."
    )
    assert codes(entry(payload, completed["id"])) == []
    assert entry(payload, completed["id"])["severity"] == "none"


def test_before_every_start_date_expected_progress_is_zero(client):
    payload = report(client, "2026-01-05")

    assert payload["week_start"] == "2026-01-05"
    assert all(project["expected_progress"] == 0 for project in payload["projects"])
    assert all("overdue" not in codes(project) for project in payload["projects"])
    assert all("schedule_lag" not in codes(project) for project in payload["projects"])


def test_overload_flag_is_repeated_on_every_project_of_the_employee(client):
    payload = report(client)
    alex_detail = "Alex Morgan is 15 hours over capacity in this week."

    assert entry(payload, 1)["risks"] == [{"code": "resource_overload", "detail": alex_detail}]
    assert entry(payload, 3)["risks"][1] == {"code": "resource_overload", "detail": alex_detail}
    for project_id in (2, 4, 5):
        assert "resource_overload" not in codes(entry(payload, project_id))


def test_staffing_flags_match_the_resource_load_endpoint(client):
    payload = report(client)
    load = client.get("/resource-load", params={"week_start": payload["week_start"]}).json()
    overloaded = {
        employee["name"]: employee["overload_hours"]
        for employee in load["employees"]
        if employee["overload_hours"] > 0
    }

    assert overloaded == {"Alex Morgan": 15}
    for project in payload["projects"]:
        for flag in project["risks"]:
            if flag["code"] == "resource_overload":
                assert flag["detail"] == (
                    f"Alex Morgan is {overloaded['Alex Morgan']} hours over capacity in this week."
                )


def test_capacity_edits_add_and_remove_staffing_flags(client):
    tightened = client.patch("/employees/5", json={"weekly_capacity_hours": 10})
    assert tightened.status_code == 200

    flagged = entry(report(client), 5)
    assert codes(flagged) == ["resource_overload"]
    assert flagged["risks"][0]["detail"] == (
        "James Reed is 2 hours over capacity in this week."
    )
    assert flagged["severity"] == "medium"

    restored = client.patch("/employees/5", json={"weekly_capacity_hours": 40})
    assert restored.status_code == 200
    assert codes(entry(report(client), 5)) == []


def test_reducing_the_assignment_clears_the_overload(client):
    assert client.patch("/assignments/2", json={"hours": 10}).status_code == 200

    payload = report(client)

    assert codes(entry(payload, 1)) == []
    assert entry(payload, 1)["severity"] == "none"
    assert codes(entry(payload, 3)) == ["budget_overrun"]
    assert entry(payload, 3)["severity"] == "high"


def test_project_edits_recalculate_the_budget_flag(client):
    assert client.patch("/projects/3", json={"forecast_cost_cents": 6000000}).status_code == 200
    balanced = entry(report(client), 3)
    assert balanced["budget_variance_cents"] == 0
    assert codes(balanced) == ["resource_overload"]
    assert balanced["severity"] == "medium"

    assert client.patch("/projects/3", json={"forecast_cost_cents": 6500000}).status_code == 200
    over = entry(report(client), 3)
    assert over["budget_variance_cents"] == 500000
    assert over["risks"][0] == {
        "code": "budget_overrun",
        "detail": "Forecast exceeds budget by 500000 cents.",
    }


def test_staffing_flags_are_ordered_by_employee_id(client):
    assert client.patch("/employees/3", json={"weekly_capacity_hours": 20}).status_code == 200

    risks = entry(report(client), 1)["risks"]

    assert [risk["detail"] for risk in risks] == [
        "Alex Morgan is 15 hours over capacity in this week.",
        "Daniel Brooks is 10 hours over capacity in this week.",
    ]


def test_a_project_can_report_budget_schedule_and_staffing_risks_in_order(client):
    project = create_project(
        client,
        name="Everything Wrong",
        budget_cents=100000,
        forecast_cost_cents=200000,
        start_date="2027-01-01",
        deadline="2027-01-05",
        progress=10,
    )
    assignment = client.post(
        "/assignments",
        json={
            "project_id": project["id"],
            "employee_id": 2,
            "week_start": REPORT_DATE,
            "hours": 30,
        },
    )
    assert assignment.status_code == 201

    result = entry(report(client), project["id"])

    assert codes(result) == ["budget_overrun", "overdue", "resource_overload"]
    assert result["severity"] == "high"
    assert result["risks"][2]["detail"] == (
        "Sarah Chen is 30 hours over capacity in this week."
    )


def test_projects_without_flags_are_listed_with_empty_risks(client):
    payload = report(client)

    assert [project["id"] for project in payload["projects"]] == [1, 2, 3, 4, 5]
    for project_id in (2, 4, 5):
        project = entry(payload, project_id)
        assert project["risks"] == []
        assert project["severity"] == "none"


def test_repeated_requests_are_identical_and_change_nothing(client):
    before_projects = client.get("/projects").json()
    before_employees = client.get("/employees").json()
    before_assignments = client.get("/assignments", params={"week_start": REPORT_DATE}).json()

    first = report(client)
    second = report(client)

    assert first == second
    assert client.get("/projects").json() == before_projects
    assert client.get("/employees").json() == before_employees
    assert client.get("/assignments", params={"week_start": REPORT_DATE}).json() == (
        before_assignments
    )


def test_empty_database_returns_no_projects(settings):
    unseeded = Settings(
        db_path=settings.db_path,
        seed_dir=settings.seed_dir,
        frontend_origin=settings.frontend_origin,
        auto_seed=False,
    )
    with TestClient(create_app(unseeded)) as client:
        payload = report(client, "2027-01-13")

    assert payload == {"as_of": "2027-01-13", "week_start": "2027-01-11", "projects": []}


def test_cors_preflight_allows_the_risk_route(client):
    response = client.options(
        "/portfolio-risk",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "GET",
        },
    )

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "http://localhost:3000"
