"""Request and response schemas for the milestone 1 API contract."""

from __future__ import annotations

from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

Priority = Literal["high", "medium", "low"]


def _strip_non_empty(value: str) -> str:
    stripped = value.strip()
    if not stripped:
        raise ValueError("must contain at least one non-whitespace character")
    return stripped


class ProjectCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str
    budget_cents: int = Field(ge=0)
    forecast_cost_cents: int = Field(ge=0)
    start_date: date
    deadline: date
    priority: Priority
    progress: int = Field(ge=0, le=100)

    @field_validator("name")
    @classmethod
    def _validate_name(cls, value: str) -> str:
        return _strip_non_empty(value)

    @model_validator(mode="after")
    def _validate_dates(self) -> "ProjectCreate":
        if self.deadline < self.start_date:
            raise ValueError("deadline must be on or after start_date")
        return self


class ProjectRead(ProjectCreate):
    id: int = Field(gt=0)


class ProjectPatch(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = None
    budget_cents: int | None = Field(default=None, ge=0)
    forecast_cost_cents: int | None = Field(default=None, ge=0)
    start_date: date | None = None
    deadline: date | None = None
    priority: Priority | None = None
    progress: int | None = Field(default=None, ge=0, le=100)

    @field_validator("name")
    @classmethod
    def _validate_name(cls, value: str | None) -> str | None:
        return None if value is None else _strip_non_empty(value)

    @model_validator(mode="after")
    def _validate_patch(self) -> "ProjectPatch":
        _require_editable_subset(self)
        return self


class EmployeeCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str
    role: str
    weekly_capacity_hours: int = Field(ge=1, le=168)

    @field_validator("name", "role")
    @classmethod
    def _validate_text(cls, value: str) -> str:
        return _strip_non_empty(value)


class EmployeeRead(EmployeeCreate):
    id: int = Field(gt=0)


class EmployeePatch(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = None
    role: str | None = None
    weekly_capacity_hours: int | None = Field(default=None, ge=1, le=168)

    @field_validator("name", "role")
    @classmethod
    def _validate_text(cls, value: str | None) -> str | None:
        return None if value is None else _strip_non_empty(value)

    @model_validator(mode="after")
    def _validate_patch(self) -> "EmployeePatch":
        _require_editable_subset(self)
        return self


class ProjectSeed(ProjectCreate):
    id: int = Field(gt=0)


class EmployeeSeed(EmployeeCreate):
    id: int = Field(gt=0)


class AssignmentSeed(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: int = Field(gt=0)
    project_id: int = Field(gt=0)
    employee_id: int = Field(gt=0)
    week_start: date
    hours: int = Field(ge=0)


def _require_editable_subset(patch: BaseModel) -> None:
    """Reject empty patches and explicit nulls for provided fields."""
    provided = patch.model_fields_set
    if not provided:
        raise ValueError("request body must contain at least one editable field")
    null_fields = sorted(field for field in provided if getattr(patch, field) is None)
    if null_fields:
        raise ValueError(f"fields must not be null: {', '.join(null_fields)}")
