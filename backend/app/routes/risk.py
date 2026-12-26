"""Portfolio risk route."""

from __future__ import annotations

from fastapi import APIRouter

from app.dependencies import AsOfQuery, ConnectionDep
from app.models import repository
from app.models.risk import PortfolioRisk
from app.services import risk

router = APIRouter(tags=["risk"])


@router.get("/portfolio-risk", response_model=PortfolioRisk)
def portfolio_risk(as_of: AsOfQuery, connection: ConnectionDep) -> dict:
    week_start = risk.week_start_for(as_of)
    return risk.build_portfolio_risk(
        as_of,
        repository.list_projects(connection),
        repository.list_employees(connection),
        repository.list_assignments_with_project_name(connection, week_start.isoformat()),
    )
