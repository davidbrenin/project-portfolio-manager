"""Shared FastAPI dependencies."""

from __future__ import annotations

import sqlite3
from collections.abc import Iterator
from datetime import date
from typing import Annotated

from fastapi import Depends, HTTPException, Query, Request, status

from app import database


def get_connection(request: Request) -> Iterator[sqlite3.Connection]:
    connection = database.connect(request.app.state.settings.db_path)
    try:
        yield connection
    finally:
        connection.close()


ConnectionDep = Annotated[sqlite3.Connection, Depends(get_connection)]


def week_start_query(
    week_start: Annotated[date, Query(description="Monday that starts the week (YYYY-MM-DD)")],
) -> date:
    """Required week selector; a week always starts on a Monday."""
    if week_start.weekday() != 0:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=[
                {
                    "type": "value_error",
                    "loc": ["query", "week_start"],
                    "msg": "Value error, week_start must be a Monday",
                    "input": week_start.isoformat(),
                }
            ],
        )
    return week_start


WeekStartQuery = Annotated[date, Depends(week_start_query)]
