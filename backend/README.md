# Backend — Project Portfolio Manager

FastAPI + SQLite backend for milestones 1 to 3. It serves the project, employee,
assignment, weekly resource load and portfolio risk routes in `docs/API_CONTRACT.md`,
`docs/API_CONTRACT_M2.md` and `docs/API_CONTRACT_M3.md`, stores data in a local SQLite
file and loads the fictional records from `data/seed`. No model key or paid service is
used.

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

On startup the backend creates or upgrades the SQLite schema and seeds the demo data
if the database was never initialized. The API is then available at
`http://127.0.0.1:8000` with interactive docs at `http://127.0.0.1:8000/docs`.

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
python scripts/seed.py           # initialize the demo data once
python scripts/seed.py --reset   # delete all rows and restore the seed records
```

Seeding runs once per database. The first start, or the first `scripts/seed.py` run,
loads the seed records and stores a `seed_initialized` marker in the `app_metadata`
table, inside the same transaction as the rows. Later starts see the marker and leave
the database alone, so records a manager deleted stay deleted, including the last
assignment of a week or the last row of a table.

A database that already holds records but has no marker was created by milestone 1 or
by milestone 2 before the marker existed. Its first start after the upgrade adopts it
exactly as it stands: the marker and any new schema objects are added, and no record is
inserted, updated or deleted. That keeps edited data, deliberately deleted rows and
assignments that were recreated under another ID intact; only a database with no
records at all is seeded automatically.

Reset is atomic and restores the documented demo scenario. The seed files are read and
validated before anything is deleted, the deletes and inserts share one transaction,
and the marker is kept, so a reset result survives the next restart. A failed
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
| `PORTFOLIO_AUTO_SEED` | `1` | Seed a database that holds no records yet |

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

## Routes (milestone 2)

| Method | Path | Result |
|---|---|---|
| GET | `/assignments?week_start=YYYY-MM-DD` | assignments for that week, ordered by ID |
| POST | `/assignments` | 201 with the created assignment |
| PATCH | `/assignments/{id}` | 200 with the updated assignment |
| DELETE | `/assignments/{id}` | 204 with an empty body |
| GET | `/resource-load?week_start=YYYY-MM-DD` | weekly load for every employee |

`week_start` is required on both GET routes and must be a Monday; another weekday or
a malformed date returns 422. Assignment hours are integers from 1 to 168 and total
hours above the weekly capacity are accepted, because overloads are the condition
the manager needs to see. Unknown assignment IDs and unknown referenced projects or
employees return 404, and a second assignment for the same employee, project and
week returns 409. The database enforces that unique combination and the hours range;
PATCH validates the merged record before saving.

## Weekly resource load

`GET /resource-load` groups the assignments of the requested week per employee,
ordered by employee ID, and returns one entry per employee even when the employee has
no assignment that week. `assigned_hours` sums the week's assignment hours,
`overload_hours` is `max(0, assigned - capacity)` and `available_hours` is
`max(0, capacity - assigned)`. The calculation is deterministic Python in
`app/services/capacity.py`; no model call is involved.

For the seed week `2027-01-11`, Alex Morgan has 55 assigned hours against a 40-hour
capacity, so the response reports 15 overload hours and the Customer Portal and
Mobile Platform breakdown.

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
    database.py       SQLite connection, schema, constraints and metadata table
    dependencies.py   request-scoped database connection
    main.py           app factory, CORS and startup seeding
    models/           pydantic schemas (projects, employees, assignments) and SQL repository
    routes/           health, project, employee, assignment and resource load routes
    services/         patch validation, seed loading, capacity and risk calculations
  scripts/seed.py     idempotent seed and explicit reset command
  tests/              pytest suite
```

## Routes (milestone 3)

| Method | Path | Result |
|---|---|---|
| GET | `/portfolio-risk?as_of=YYYY-MM-DD` | risk report for every project |

`as_of` is required and must be an ISO date; a missing or malformed value returns 422.
It drives both the schedule calculation and the Monday of the staffing week, which is
returned as `week_start`. Every project is included in ID order, including projects
with no flags, which report `severity: "none"` and an empty `risks` array.

## Portfolio risk rules

All calculations live in `app/services/risk.py` and run on the persisted records of
each request; nothing is written.

- `budget_variance_cents` is forecast minus budget. `budget_overrun` is flagged when it
  is positive, including for a zero budget.
- `expected_progress` is `floor(100 * elapsed calendar days / total days)` from
  `start_date` to `deadline`, clamped to 0-100. A single-day project reports 0 before
  its date and 100 on or after it.
- `schedule_gap` is expected minus actual progress. `overdue` is flagged when `as_of`
  is after the deadline and progress is below 100; otherwise `schedule_lag` is flagged
  when the gap is at least 10 points and progress is below 100.
- `resource_overload` is flagged once per employee with positive weekly overload who
  has an assignment on the project in the selected week. The employee's full overload
  appears in the detail of every project they are assigned to that week, ordered by
  employee ID. The numbers come from the same capacity service as `/resource-load`.
- Flag order is `budget_overrun`, then `overdue` or `schedule_lag`, then
  `resource_overload`. Severity is `high` for `budget_overrun` or `overdue`, `medium`
  for any other flag and `none` without flags.

On the seed reference date `2027-01-11`, Mobile Platform is 800000 cents over its
budget and reports a high-severity budget overrun plus Alex Morgan's overload, while
Customer Portal reports only that overload and Inventory System stays clean at 85%
progress with a 4-point schedule gap.

## Limitations

- Only assignments can be deleted; projects and employees still have no delete route.
- Analysis, recommendation and decision routes are deferred to later milestones.
- No authentication or multi-company support (out of scope).
- The API is authoritative; AI explanations are not part of milestones 1 to 3.
- Risk severities aggregate to the highest flag on the project; the endpoint does not
  rank projects or suggest corrective actions, which belongs to a later milestone.
- Weeks are Monday-based: `week_start` on a Tuesday is rejected with 422. This is the
  reading of "a week starts on Monday" in `docs/API_CONTRACT_M2.md`; relaxing it only
  touches the validator in `app/dependencies.py` and `app/models/resources.py`.
- Databases created by milestone 1 keep their original `hours >= 0` column check until
  the assignments table is recreated; the API and the new schema enforce 1-168 either
  way. The unique employee/project/week index is added to existing databases on
  startup.
- CORS allows one origin; change `PORTFOLIO_FRONTEND_ORIGIN` if the frontend runs
  elsewhere.
