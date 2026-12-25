"""Deterministic weekly capacity calculations.

Business rules live here so they stay separated from transport and from any future
AI explanation layer.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date


@dataclass(frozen=True)
class WeeklyTotals:
    assigned_hours: int
    overload_hours: int
    available_hours: int


def weekly_totals(capacity_hours: int, assigned_hours: int) -> WeeklyTotals:
    """Totals for one employee. Overload is reported, never blocked."""
    return WeeklyTotals(
        assigned_hours=assigned_hours,
        overload_hours=max(0, assigned_hours - capacity_hours),
        available_hours=max(0, capacity_hours - assigned_hours),
    )


def build_weekly_load(
    week_start: date,
    employees: list[dict],
    assignments: list[dict],
) -> dict:
    """Combine stored rows into the weekly load object.

    ``employees`` and ``assignments`` are ordered by ID by the repository. Each
    assignment row carries ``project_name`` from its project.
    """
    assignments_by_employee: dict[int, list[dict]] = {}
    for assignment in assignments:
        assignments_by_employee.setdefault(assignment["employee_id"], []).append(assignment)

    employee_loads = []
    for employee in employees:
        rows = assignments_by_employee.get(employee["id"], [])
        totals = weekly_totals(
            employee["weekly_capacity_hours"],
            sum(row["hours"] for row in rows),
        )
        employee_loads.append(
            {
                "employee_id": employee["id"],
                "name": employee["name"],
                "role": employee["role"],
                "capacity_hours": employee["weekly_capacity_hours"],
                "assigned_hours": totals.assigned_hours,
                "overload_hours": totals.overload_hours,
                "available_hours": totals.available_hours,
                "assignments": [
                    {
                        "assignment_id": row["id"],
                        "project_id": row["project_id"],
                        "project_name": row["project_name"],
                        "hours": row["hours"],
                    }
                    for row in rows
                ],
            }
        )

    return {"week_start": week_start, "employees": employee_loads}
