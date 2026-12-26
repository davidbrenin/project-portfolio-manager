"""Portfolio risk schemas for the milestone 3 contract."""

from __future__ import annotations

from datetime import date
from typing import Literal

from pydantic import BaseModel

from app.models.schemas import Priority

RiskCode = Literal["budget_overrun", "overdue", "schedule_lag", "resource_overload"]
Severity = Literal["high", "medium", "none"]


class RiskFlag(BaseModel):
    code: RiskCode
    detail: str


class ProjectRisk(BaseModel):
    id: int
    name: str
    priority: Priority
    budget_cents: int
    forecast_cost_cents: int
    budget_variance_cents: int
    start_date: date
    deadline: date
    progress: int
    expected_progress: int
    schedule_gap: int
    severity: Severity
    risks: list[RiskFlag]


class PortfolioRisk(BaseModel):
    as_of: date
    week_start: date
    projects: list[ProjectRisk]
