# Resource API contract

Existing milestone 1 routes remain unchanged. Dates use YYYY-MM-DD. IDs are positive integers. A week starts on Monday.

## Assignment
```json
{"id":2,"project_id":3,"employee_id":1,"week_start":"2027-01-11","hours":25}
```

Create requires all fields except id. Hours are integers from 1 to 168. Referenced projects and employees must exist. The same employee, project and week may appear only once. Total hours above capacity are allowed.

| Method | Path | Body | Response |
|---|---|---|---|
| GET | /assignments?week_start=2027-01-11 | none | Assignment[] ordered by id |
| POST | /assignments | Assignment without id | 201 Assignment |
| PATCH | /assignments/{id} | Nonempty subset of editable fields | 200 Assignment |
| DELETE | /assignments/{id} | none | 204, empty body |
| GET | /resource-load?week_start=2027-01-11 | none | Weekly load object |

The week_start query parameter is required on both GET routes. Return 422 with FastAPI-style detail for invalid fields or dates. Return 404 for unknown assignment IDs or referenced records. Return 409 for duplicate employee/project/week combinations. Reject unknown fields and explicit nulls. Validate the complete record after a patch.

## Weekly load
```json
{
  "week_start":"2027-01-11",
  "employees":[{
    "employee_id":1,"name":"Alex Morgan","role":"Designer",
    "capacity_hours":40,"assigned_hours":55,"overload_hours":15,"available_hours":0,
    "assignments":[
      {"assignment_id":1,"project_id":1,"project_name":"Customer Portal","hours":30},
      {"assignment_id":2,"project_id":3,"project_name":"Mobile Platform","hours":25}
    ]
  }]
}
```

The example shows one employee. Return all employees ordered by ID, with assignments ordered by ID. Sum hours only for the requested week. Overload is max(0, assigned minus capacity). Available is max(0, capacity minus assigned). An employee with no assignments has an empty array and zero assigned and overload hours.

Persist the uniqueness rule and enforce it on create and update. Preserve existing seed data and milestone 1 behavior.

