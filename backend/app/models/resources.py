"""Assignment and weekly resource load schemas for the milestone 2 contract."""

from __future__ import annotations

from datetime import date

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.models.schemas import require_editable_subset


def monday_week_start(value: date) -> date:
    if value.weekday() != 0:
        raise ValueError("week_start must be a Monday")
    return value


class AssignmentFields(BaseModel):
    model_config = ConfigDict(extra="forbid")

    project_id: int = Field(gt=0)
    employee_id: int = Field(gt=0)
    week_start: date
    hours: int = Field(ge=1, le=168)

    @field_validator("week_start")
    @classmethod
    def _validate_week_start(cls, value: date) -> date:
        return monday_week_start(value)


class AssignmentCreate(AssignmentFields):
    pass


class AssignmentRead(AssignmentFields):
    id: int = Field(gt=0)


class AssignmentSeed(AssignmentFields):
    id: int = Field(gt=0)


class AssignmentPatch(BaseModel):
    model_config = ConfigDict(extra="forbid")

    project_id: int | None = Field(default=None, gt=0)
    employee_id: int | None = Field(default=None, gt=0)
    week_start: date | None = None
    hours: int | None = Field(default=None, ge=1, le=168)

    @field_validator("week_start")
    @classmethod
    def _validate_week_start(cls, value: date | None) -> date | None:
        return None if value is None else monday_week_start(value)

    @model_validator(mode="after")
    def _validate_patch(self) -> "AssignmentPatch":
        require_editable_subset(self)
        return self


class LoadAssignment(BaseModel):
    assignment_id: int
    project_id: int
    project_name: str
    hours: int


class EmployeeLoad(BaseModel):
    employee_id: int
    name: str
    role: str
    capacity_hours: int
    assigned_hours: int
    overload_hours: int
    available_hours: int
    assignments: list[LoadAssignment]


class WeeklyLoad(BaseModel):
    week_start: date
    employees: list[EmployeeLoad]
