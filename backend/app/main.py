"""FastAPI application factory and startup lifecycle."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import database
from app.config import Settings
from app.routes import assignments, employees, health, projects, resources
from app.services import seed

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings: Settings = app.state.settings
    connection = database.connect(settings.db_path)
    try:
        database.init_schema(connection)
        if settings.auto_seed:
            result = seed.ensure_seeded(connection, settings.seed_dir)
            if result is None:
                logger.info("Seed data already initialized; startup seeding skipped")
            else:
                logger.info("Seed data initialized: %s", result.summary())
    finally:
        connection.close()
    yield


def create_app(settings: Settings | None = None) -> FastAPI:
    app = FastAPI(title="Project Portfolio Manager API", version="0.1.0", lifespan=lifespan)
    app.state.settings = settings or Settings.from_env()
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[app.state.settings.frontend_origin],
        allow_credentials=False,
        allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type"],
    )
    app.include_router(health.router)
    app.include_router(projects.router)
    app.include_router(employees.router)
    app.include_router(assignments.router)
    app.include_router(resources.router)
    return app


app = create_app()
