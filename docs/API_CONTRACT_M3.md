# Portfolio risk API

Existing routes remain unchanged. Dates are ISO YYYY-MM-DD.

## GET /portfolio-risk?as_of=2027-01-11

The required as_of date determines both schedule calculations and the Monday of the staffing week. Invalid or missing dates return FastAPI-style 422. The response contains as_of, week_start and projects ordered by project ID.

Each project contains id, name, priority, budget_cents, forecast_cost_cents, budget_variance_cents, start_date, deadline, progress, expected_progress, schedule_gap, severity and risks. Severity is high, medium or none. Risks is an ordered array of objects with code and detail. Detail is a short human-readable explanation. A project with no flags has an empty risks array.

Example project risk fields

```json
{
  "id": 3,
  "name": "Mobile Platform",
  "priority": "high",
  "budget_cents": 6000000,
  "forecast_cost_cents": 6800000,
  "budget_variance_cents": 800000,
  "start_date": "2027-01-04",
  "deadline": "2027-03-12",
  "progress": 30,
  "expected_progress": 10,
  "schedule_gap": -20,
  "severity": "high",
  "risks": [
    {"code": "budget_overrun", "detail": "Forecast exceeds budget by 800000 cents."},
    {"code": "resource_overload", "detail": "Alex Morgan is 15 hours over capacity in this week."}
  ]
}
```

## Calculation rules

- Budget variance is forecast minus budget in cents. Flag budget_overrun when positive, including when budget is zero.
- Expected progress is the floor of 100 times elapsed calendar days divided by the number of days from start to deadline, clamped to 0–100. For a single-day project use 0 before the date and 100 on or after it.
- Schedule gap is expected progress minus actual progress. Flag overdue when as_of is after the deadline and progress is below 100. Otherwise flag schedule_lag when gap is at least 10 and progress is below 100.
- Flag resource_overload for each employee with positive weekly overload who has an assignment on this project in the selected week. The full overload belongs to the employee, not to an individual project. Include the employee name and excess hours in the detail. Order these flags by employee ID.
- Risk order is budget_overrun, overdue or schedule_lag, then resource_overload. Severity is high for budget_overrun or overdue, medium for any other flag, and none when there are no flags.
- Calculate from current persisted records on each request. The reference date controls calculations, not historical snapshots. No records are modified.
