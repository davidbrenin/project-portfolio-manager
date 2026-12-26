# Recommendation preview API

Existing routes remain unchanged. Dates are ISO YYYY-MM-DD. Preview is read-only.

## POST /recommendations/preview

Request body

```json
{"as_of":"2027-01-11"}
```

Require a valid date and reject unknown fields with FastAPI-style 422 details. Return 200 with as_of, source_week, target_week and options. Source week is the Monday containing as_of. Target week is the following Monday.

Each option contains the following fields.

| Field | Meaning |
|---|---|
| source_assignment_id, employee_id, project_id | Existing record IDs |
| employee_name, project_name | Display names |
| source_week, target_week | Monday dates |
| move_hours | Positive integer hours to move |
| source_assigned_before, source_assigned_after | Employee totals for source week |
| target_assigned_before, target_assigned_after | Employee totals for target week |
| capacity_hours | Employee weekly capacity |
| source_overload_after, target_available_after | Nonnegative hours after the proposed move |
| explanation | Short deterministic human-readable explanation |

## Generation rules

- Read current projects, employees and assignments for both weeks. Each option is evaluated independently against the same unchanged plan.
- Consider each source assignment belonging to an employee with positive source overload. Skip completed projects, projects whose deadline is before target_week, and assignments with fewer than 2 hours.
- Skip a candidate if the same employee and project already have an assignment in the target week. Skip when the employee has no available target capacity.
- Move the minimum of source overload, source assignment hours minus 1, and target available capacity. Keep at least 1 hour in the source assignment. Emit no option if the result is zero.
- Calculate source and target totals across all projects. Source overload after is max(0, source assigned after minus capacity). Target availability after is max(0, capacity minus target assigned after).
- Rank by lowest source overload after, then highest move hours, then lowest project priority (low, medium, high), then source assignment ID ascending. Return all qualifying options in this order. An empty options array is a successful result.
- Use LangGraph to coordinate evaluation and ranking. No model calls or database writes occur.
