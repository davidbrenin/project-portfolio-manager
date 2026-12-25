"""Shared pytest fixtures."""

from __future__ import annotations

import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

BACKEND_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = BACKEND_ROOT.parent
sys.path.insert(0, str(BACKEND_ROOT))

from app.config import Settings  # noqa: E402
from app.main import create_app  # noqa: E402

SEED_DIR = REPO_ROOT / "data" / "seed"


@pytest.fixture
def seed_dir() -> Path:
    return SEED_DIR


@pytest.fixture
def db_path(tmp_path: Path) -> Path:
    return tmp_path / "portfolio-test.db"


@pytest.fixture
def settings(db_path: Path, seed_dir: Path) -> Settings:
    return Settings(
        db_path=db_path,
        seed_dir=seed_dir,
        frontend_origin="http://localhost:3000",
        auto_seed=True,
    )


@pytest.fixture
def client(settings: Settings):
    with TestClient(create_app(settings)) as test_client:
        yield test_client
