# API contract

## Conventions

The backend serves JSON. Milestone 1 routes are marked below. IDs are positive integers. Dates use YYYY-MM-DD. Money is integer USD cents. Progress is an integer from 0 to 100. Priority is one of high, medium or low. Names are trimmed and must contain at least one non-whitespace character.

Successful list routes return arrays. Create routes return the created object with status 201. Patch routes accept a nonempty subset of editable fields and return the updated object with status 200. Unknown IDs return 404. Invalid input returns 422 with a FastAPI-style detail field.

## Objects

```json
{
  "id": 1,
  "name": "Customer Portal",
  "budget_cents": 4500000,
  "forecast_cost_cents": 4200000,
  "start_date": "2026-12-14",
  "deadline": "2027-01-22",
  "priority": "high",
  "progress": 65
}
```

Project create requires all fields except id. Budget and forecast must be nonnegative. Deadline must be on or after start date. Validate the complete record after a patch.

```json
{
  "id": 1,
  "name": "Alex Morgan",
  "role": "Designer",
  "weekly_capacity_hours": 40
}
```

Employee create requires all fields except id. Weekly capacity must be an integer from 1 to 168.

## Milestone 1 routes

| Method | Path | Body | Response |
|---|---|---|---|
| GET | /projects | none | Project[] |
| POST | /projects | Project without id | Project |
| GET | /projects/{id} | none | Project |
| PATCH | /projects/{id} | partial Project without id | Project |
| GET | /employees | none | Employee[] |
| POST | /employees | Employee without id | Employee |
| GET | /employees/{id} | none | Employee |
| PATCH | /employees/{id} | partial Employee without id | Employee |
| GET | /health | none | {"status":"ok"} |

Lists are ordered by ID. Reject unknown fields in request bodies. Deletion is outside milestone 1.

## Later routes

Assignments, dashboard metrics, analysis and recommendation decisions will be specified before their implementation milestones. The seed already includes assignments for future analysis.

## Local connection

The frontend uses a configurable API base URL, initially http://127.0.0.1:8000. The backend permits the configured local frontend origin, initially http://localhost:3000. Document any changes in the README.
