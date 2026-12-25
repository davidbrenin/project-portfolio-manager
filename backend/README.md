# Backend — Project Portfolio Manager

FastAPI + SQLite backend for milestone 1. It serves the project and employee routes
in `docs/API_CONTRACT.md`, stores data in a local SQLite file and loads the
fictional records from `data/seed`. No model key or paid service is used.

## Requirements

Python 3.11 or newer. Dependencies are pinned in `requirements.txt`.

## Setup

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

## Run the API

```bash
cd backend
source .venv/bin/activate
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

On startup the backend creates the SQLite schema and inserts any missing seed
records. The API is then available at `http://127.0.0.1:8000` with interactive
docs at `http://127.0.0.1:8000/docs`.

Quick check:

```bash
curl http://127.0.0.1:8000/health
curl http://127.0.0.1:8000/projects
```

## Seed data and demo reset

Seed files are read from `data/seed` and are never modified by the backend.

```bash
cd backend
source .venv/bin/activate
python scripts/seed.py           # insert missing seed records, keep existing edits
python scripts/seed.py --reset   # delete all rows and restore the seed records
```

Seeding is idempotent: records are inserted with their supplied IDs and existing
rows are left untouched, so repeated runs create no duplicates and preserve edits.
Assignments are seeded for later milestones; they have no routes in milestone 1.

Reset is atomic. The seed files are read and validated before anything is deleted,
and the deletes plus the inserts run in a single transaction, so a failed
restoration rolls back and leaves the previous data untouched.

## Tests

```bash
cd backend
source .venv/bin/activate
python -m pytest -q
```

Tests use a temporary SQLite file per test, so the development database is not
touched.

## Concurrency

Each request opens its own SQLite connection, which is closed when the request
finishes. Connections are opened with `check_same_thread=False` because FastAPI runs
sync dependencies and sync endpoints in a worker thread pool and may use different
threads for the two; a connection is never shared by concurrent requests, so this
does not expose a connection to parallel use. Writes are serialized by SQLite and
wait up to five seconds (`busy_timeout`) before reporting a lock conflict.

## Configuration

Copy `.env.example` to `.env`, export it (`set -a && source .env && set +a`) or set
the variables directly. Defaults work for local development.

| Variable | Default | Purpose |
|---|---|---|
| `PORTFOLIO_DB_PATH` | `backend/portfolio.db` | SQLite file location |
| `PORTFOLIO_SEED_DIR` | `<repo>/data/seed` | Seed JSON directory |
| `PORTFOLIO_FRONTEND_ORIGIN` | `http://localhost:3000` | Single CORS origin |
| `PORTFOLIO_AUTO_SEED` | `1` | Insert missing seed records at startup |

Relative paths resolve from the current working directory.

## Routes (milestone 1)

| Method | Path | Result |
|---|---|---|
| GET | `/health` | `{"status":"ok"}` |
| GET | `/projects` | seeded and created projects, ordered by ID |
| POST | `/projects` | 201 with the created project |
| GET | `/projects/{id}` | project or 404 |
| PATCH | `/projects/{id}` | 200 with the updated project |
| GET | `/employees` | seeded and created employees, ordered by ID |
| POST | `/employees` | 201 with the created employee |
| GET | `/employees/{id}` | employee or 404 |
| PATCH | `/employees/{id}` | 200 with the updated employee |

Validation follows the contract: unknown body fields are rejected, names are
trimmed and must not be blank, money is nonnegative integer cents, dates are
`YYYY-MM-DD`, `deadline` must not precede `start_date`, `progress` is 0–100,
`priority` is `high`/`medium`/`low` and `weekly_capacity_hours` is 1–168. PATCH
bodies must contain at least one non-null editable field and the merged record is
revalidated, so a partial change cannot leave a project inconsistent.

Employee `role` is also trimmed and must not be blank. This is a conservative
reading of the contract's "names are trimmed" rule; report it if the product owner
wants blank roles accepted.

## Layout

```text
backend/
  app/
    config.py         settings from environment variables
    database.py       SQLite connection, schema and constraints
    dependencies.py   request-scoped database connection
    main.py           app factory, CORS and startup seeding
    models/           pydantic schemas and SQL repository
    routes/           health, project and employee routes
    services/         patch validation and seed loading
  scripts/seed.py     idempotent seed and explicit reset command
  tests/              pytest suite
```

## Limitations

- Assignment, dashboard, analysis, recommendation and decision routes are deferred
  to later milestones; only assignment persistence and seed data exist now.
- No delete endpoints, authentication or multi-company support (out of scope).
- The API is authoritative; business calculations and AI explanations are not part
  of milestone 1.
- CORS allows one origin; change `PORTFOLIO_FRONTEND_ORIGIN` if the frontend runs
  elsewhere.
