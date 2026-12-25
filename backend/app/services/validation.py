"""Patch merging and validation error translation."""

from __future__ import annotations

from typing import TypeVar

from fastapi.exceptions import RequestValidationError
from pydantic import BaseModel, ValidationError

SchemaT = TypeVar("SchemaT", bound=BaseModel)


def to_request_validation_error(exc: ValidationError) -> RequestValidationError:
    """Convert a pydantic error into FastAPI's 422 response shape."""
    errors = []
    for error in exc.errors():
        error = dict(error)
        error["loc"] = ("body", *error["loc"])
        errors.append(error)
    return RequestValidationError(errors)


def apply_patch(schema: type[SchemaT], existing: dict, patch: BaseModel) -> dict:
    """Merge a patch into an existing record and validate the complete record."""
    merged = {key: value for key, value in existing.items() if key != "id"}
    merged.update(patch.model_dump(exclude_unset=True))
    try:
        validated = schema.model_validate(merged)
    except ValidationError as exc:
        raise to_request_validation_error(exc) from exc
    return validated.model_dump(mode="json")
