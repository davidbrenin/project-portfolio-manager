"""Project routes."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, status

from app.dependencies import ConnectionDep
from app.models import repository
from app.models.schemas import ProjectCreate, ProjectPatch, ProjectRead
from app.services.validation import apply_patch

router = APIRouter(prefix="/projects", tags=["projects"])


def _require_project(connection, project_id: int) -> dict:
    project = repository.get_project(connection, project_id)
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    return project


@router.get("", response_model=list[ProjectRead])
def list_projects(connection: ConnectionDep) -> list[dict]:
    return repository.list_projects(connection)


@router.post("", response_model=ProjectRead, status_code=status.HTTP_201_CREATED)
def create_project(payload: ProjectCreate, connection: ConnectionDep) -> dict:
    data = payload.model_dump(mode="json")
    with connection:
        project_id = repository.insert_project(connection, data)
    return _require_project(connection, project_id)


@router.get("/{project_id}", response_model=ProjectRead)
def get_project(project_id: int, connection: ConnectionDep) -> dict:
    return _require_project(connection, project_id)


@router.patch("/{project_id}", response_model=ProjectRead)
def patch_project(project_id: int, payload: ProjectPatch, connection: ConnectionDep) -> dict:
    existing = _require_project(connection, project_id)
    data = apply_patch(ProjectCreate, existing, payload)
    with connection:
        updated = repository.update_project(connection, project_id, data)
    if updated is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    return updated
