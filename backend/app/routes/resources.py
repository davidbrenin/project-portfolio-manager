"""Weekly resource load route."""

from __future__ import annotations

from fastapi import APIRouter

from app.dependencies import ConnectionDep, WeekStartQuery
from app.models import repository
from app.models.resources import WeeklyLoad
from app.services import capacity

router = APIRouter(tags=["resources"])


@router.get("/resource-load", response_model=WeeklyLoad)
def resource_load(week_start: WeekStartQuery, connection: ConnectionDep) -> dict:
    employees = repository.list_employees(connection)
    assignments = repository.list_assignments_with_project_name(connection, week_start.isoformat())
    return capacity.build_weekly_load(week_start, employees, assignments)
