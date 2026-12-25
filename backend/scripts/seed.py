#!/usr/bin/env python3
"""Seed or reset the local demo database from data/seed.

Usage:
    python scripts/seed.py           # idempotent: insert missing seed records only
    python scripts/seed.py --reset   # explicit demo reset: delete all rows, restore seed
"""

from __future__ import annotations

import argparse
import sqlite3
import sys
from pathlib import Path

from pydantic import ValidationError

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import database  # noqa: E402
from app.config import Settings  # noqa: E402
from app.services import seed  # noqa: E402


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Load or reset fictional portfolio seed data.")
    parser.add_argument(
        "--reset",
        action="store_true",
        help="Delete all existing rows before loading the seed records.",
    )
    args = parser.parse_args(argv)

    settings = Settings.from_env()
    if not settings.seed_dir.is_dir():
        print(f"Seed directory not found: {settings.seed_dir}", file=sys.stderr)
        return 1

    action = "Reset" if args.reset else "Seeded"
    connection = database.connect(settings.db_path)
    outcome = None
    try:
        database.init_schema(connection)
        if args.reset:
            result = seed.reset_database(connection, settings.seed_dir)
        else:
            outcome = seed.ensure_seeded(connection, settings.seed_dir)
            result = outcome.result
    except (sqlite3.Error, ValidationError, ValueError) as exc:
        # The transaction was rolled back, so previously stored data is unchanged.
        print(f"{action} failed, existing data kept: {exc}", file=sys.stderr)
        return 1
    finally:
        connection.close()

    if outcome is not None and result is None:
        print(f"Seed data at {settings.db_path}: {outcome.summary()}")
        return 0

    print(f"{action} database at {settings.db_path}: {result.summary()}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
