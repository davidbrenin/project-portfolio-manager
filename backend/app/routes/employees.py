"""Employee routes."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, status

from app.dependencies import ConnectionDep
from app.models import repository
from app.models.schemas import EmployeeCreate, EmployeePatch, EmployeeRead
from app.services.validation import apply_patch

router = APIRouter(prefix="/employees", tags=["employees"])


def _require_employee(connection, employee_id: int) -> dict:
    employee = repository.get_employee(connection, employee_id)
    if employee is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Employee not found")
    return employee


@router.get("", response_model=list[EmployeeRead])
def list_employees(connection: ConnectionDep) -> list[dict]:
    return repository.list_employees(connection)


@router.post("", response_model=EmployeeRead, status_code=status.HTTP_201_CREATED)
def create_employee(payload: EmployeeCreate, connection: ConnectionDep) -> dict:
    data = payload.model_dump(mode="json")
    with connection:
        employee_id = repository.insert_employee(connection, data)
    return _require_employee(connection, employee_id)


@router.get("/{employee_id}", response_model=EmployeeRead)
def get_employee(employee_id: int, connection: ConnectionDep) -> dict:
    return _require_employee(connection, employee_id)


@router.patch("/{employee_id}", response_model=EmployeeRead)
def patch_employee(employee_id: int, payload: EmployeePatch, connection: ConnectionDep) -> dict:
    existing = _require_employee(connection, employee_id)
    data = apply_patch(EmployeeCreate, existing, payload)
    with connection:
        updated = repository.update_employee(connection, employee_id, data)
    if updated is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Employee not found")
    return updated
