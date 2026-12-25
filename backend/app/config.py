"""Runtime configuration read from environment variables."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = BACKEND_ROOT.parent


def _env_flag(name: str, default: bool) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


@dataclass(frozen=True)
class Settings:
    """Backend settings. Defaults target a local, dependency-free demo setup."""

    db_path: Path = BACKEND_ROOT / "portfolio.db"
    seed_dir: Path = REPO_ROOT / "data" / "seed"
    frontend_origin: str = "http://localhost:3000"
    auto_seed: bool = True

    @classmethod
    def from_env(cls) -> "Settings":
        return cls(
            db_path=Path(os.getenv("PORTFOLIO_DB_PATH", str(BACKEND_ROOT / "portfolio.db"))),
            seed_dir=Path(os.getenv("PORTFOLIO_SEED_DIR", str(REPO_ROOT / "data" / "seed"))),
            frontend_origin=os.getenv("PORTFOLIO_FRONTEND_ORIGIN", "http://localhost:3000"),
            auto_seed=_env_flag("PORTFOLIO_AUTO_SEED", True),
        )
