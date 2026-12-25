"""Assignment routes for the milestone 2 resource contract."""

from __future__ import annotations

import sqlite3

from fastapi import APIRouter, HTTPException, Response, status

from app.dependencies import ConnectionDep, WeekStartQuery
from app.models import repository
from app.models.resources import AssignmentCreate, AssignmentPatch, AssignmentRead
from app.services.validation import apply_patch

router = APIRouter(prefix="/assignments", tags=["assignments"])

DUPLICATE_MESSAGE = "Employee is already assigned to this project for that week"


def _require_assignment(connection, assignment_id: int) -> dict:
    assignment = repository.get_assignment(connection, assignment_id)
    if assignment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assignment not found")
    return assignment


def _validate_references(connection, data: dict) -> None:
    if repository.get_project(connection, data["project_id"]) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    if repository.get_employee(connection, data["employee_id"]) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Employee not found")


def _validate_unique(connection, data: dict, assignment_id: int | None = None) -> None:
    duplicate = repository.find_assignment(
        connection,
        data["project_id"],
        data["employee_id"],
        data["week_start"],
        exclude_id=assignment_id,
    )
    if duplicate is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=DUPLICATE_MESSAGE)


def _integrity_error(exc: sqlite3.IntegrityError) -> HTTPException:
    """Map a database constraint failure, for example from a concurrent write."""
    message = str(exc).lower()
    if "unique" in message:
        return HTTPException(status_code=status.HTTP_409_CONFLICT, detail=DUPLICATE_MESSAGE)
    if "foreign key" in message:
        return HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Referenced project or employee not found",
        )
    return HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=str(exc))


@router.get("", response_model=list[AssignmentRead])
def list_assignments(week_start: WeekStartQuery, connection: ConnectionDep) -> list[dict]:
    return repository.list_assignments(connection, week_start.isoformat())


@router.post("", response_model=AssignmentRead, status_code=status.HTTP_201_CREATED)
def create_assignment(payload: AssignmentCreate, connection: ConnectionDep) -> dict:
    data = payload.model_dump(mode="json")
    _validate_references(connection, data)
    _validate_unique(connection, data)
    with connection:
        try:
            assignment_id = repository.insert_assignment(connection, data)
        except sqlite3.IntegrityError as exc:
            raise _integrity_error(exc) from exc
    return _require_assignment(connection, assignment_id)


@router.patch("/{assignment_id}", response_model=AssignmentRead)
def patch_assignment(assignment_id: int, payload: AssignmentPatch, connection: ConnectionDep) -> dict:
    existing = _require_assignment(connection, assignment_id)
    data = apply_patch(AssignmentCreate, existing, payload)
    _validate_references(connection, data)
    _validate_unique(connection, data, assignment_id=assignment_id)
    with connection:
        try:
            updated = repository.update_assignment(connection, assignment_id, data)
        except sqlite3.IntegrityError as exc:
            raise _integrity_error(exc) from exc
    return updated


@router.delete("/{assignment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_assignment(assignment_id: int, connection: ConnectionDep) -> Response:
    _require_assignment(connection, assignment_id)
    with connection:
        repository.delete_assignment(connection, assignment_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
