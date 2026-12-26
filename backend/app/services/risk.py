"""Deterministic portfolio risk calculations for the milestone 3 contract.

Every rule from docs/API_CONTRACT_M3.md lives here so it stays separate from
transport, persistence and any future AI explanation layer.
"""

from __future__ import annotations

from datetime import date, timedelta

from app.services.capacity import build_weekly_load

SCHEDULE_LAG_THRESHOLD = 10
HIGH_SEVERITY_CODES = frozenset({"budget_overrun", "overdue"})


def week_start_for(as_of: date) -> date:
    """Monday that starts the staffing week containing ``as_of``."""
    return as_of - timedelta(days=as_of.weekday())


def budget_variance_cents(project: dict) -> int:
    """Forecast minus budget; positive means the forecast exceeds the budget."""
    return project["forecast_cost_cents"] - project["budget_cents"]


def expected_progress(start_date: date, deadline: date, as_of: date) -> int:
    """Progress a project should have reached by ``as_of``, from 0 to 100."""
    total_days = (deadline - start_date).days
    if total_days <= 0:
        return 100 if as_of >= start_date else 0
    elapsed_days = (as_of - start_date).days
    return max(0, min(100, (100 * elapsed_days) // total_days))


def schedule_gap(expected: int, progress: int) -> int:
    """Expected minus actual progress; positive means the project is behind."""
    return expected - progress


def severity_for(risks: list[dict]) -> str:
    codes = {risk["code"] for risk in risks}
    if codes & HIGH_SEVERITY_CODES:
        return "high"
    return "medium" if risks else "none"


def _days_text(days: int) -> str:
    return f"{days} day" if days == 1 else f"{days} days"


def overloads_by_project(load: dict) -> dict[int, list[tuple[int, str, int]]]:
    """Map project id to ``(employee_id, name, overload_hours)`` for over capacity staff."""
    result: dict[int, list[tuple[int, str, int]]] = {}
    for employee in load["employees"]:
        if employee["overload_hours"] <= 0:
            continue
        for assignment in employee["assignments"]:
            result.setdefault(assignment["project_id"], []).append(
                (employee["employee_id"], employee["name"], employee["overload_hours"])
            )
    return result


def _schedule_risk(
    start_date: date,
    deadline: date,
    progress: int,
    expected: int,
    as_of: date,
) -> dict | None:
    if as_of > deadline and progress < 100:
        days_late = (as_of - deadline).days
        return {
            "code": "overdue",
            "detail": (
                f"Deadline {deadline.isoformat()} passed {_days_text(days_late)} ago "
                f"with progress at {progress}%."
            ),
        }
    if expected - progress >= SCHEDULE_LAG_THRESHOLD and progress < 100:
        return {
            "code": "schedule_lag",
            "detail": f"Expected progress {expected}% but actual progress is {progress}%.",
        }
    return None


def project_risk(project: dict, as_of: date, overloads: dict[int, list[tuple[int, str, int]]]) -> dict:
    start_date = date.fromisoformat(project["start_date"])
    deadline = date.fromisoformat(project["deadline"])
    expected = expected_progress(start_date, deadline, as_of)

    risks: list[dict] = []
    variance = budget_variance_cents(project)
    if variance > 0:
        risks.append(
            {
                "code": "budget_overrun",
                "detail": f"Forecast exceeds budget by {variance} cents.",
            }
        )

    schedule = _schedule_risk(start_date, deadline, project["progress"], expected, as_of)
    if schedule is not None:
        risks.append(schedule)

    for _employee_id, name, overload_hours in sorted(overloads.get(project["id"], [])):
        risks.append(
            {
                "code": "resource_overload",
                "detail": f"{name} is {overload_hours} hours over capacity in this week.",
            }
        )

    return {
        "id": project["id"],
        "name": project["name"],
        "priority": project["priority"],
        "budget_cents": project["budget_cents"],
        "forecast_cost_cents": project["forecast_cost_cents"],
        "budget_variance_cents": variance,
        "start_date": project["start_date"],
        "deadline": project["deadline"],
        "progress": project["progress"],
        "expected_progress": expected,
        "schedule_gap": schedule_gap(expected, project["progress"]),
        "severity": severity_for(risks),
        "risks": risks,
    }


def build_portfolio_risk(
    as_of: date,
    projects: list[dict],
    employees: list[dict],
    assignments: list[dict],
) -> dict:
    """Risk report for every project, ordered by project ID.

    ``assignments`` are the rows of the week containing ``as_of`` and carry the
    project name. Weekly overload comes from the shared capacity service so the
    staffing numbers stay identical to ``GET /resource-load``.
    """
    week_start = week_start_for(as_of)
    load = build_weekly_load(week_start, employees, assignments)
    overloads = overloads_by_project(load)

    return {
        "as_of": as_of,
        "week_start": week_start,
        "projects": [project_risk(project, as_of, overloads) for project in projects],
    }
