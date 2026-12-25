# Milestone 3 — Portfolio risk analysis

## Goal

Give a portfolio manager a repeatable view of budget, schedule and staffing risks for a chosen reference date. The page explains each flag using the underlying numbers.

## Scope

- Calculate risks in a deterministic backend service and expose the portfolio risk endpoint in API_CONTRACT_M3.md.
- Add a Portfolio risks page with a reference-date picker, summary, project risk details and clear loading, empty, error and retry states.
- Use the existing fictional data and default to 2027-01-11. Preserve all earlier behavior.
- No model key, paid service, recommendation generation, schedule changes or approvals are required.

## Demonstration

On 2027-01-11, Mobile Platform is $8,000 over its $60,000 budget. Alex Morgan has 55 assigned hours against 40 capacity, affecting Customer Portal and Mobile Platform. Inventory System has 85% progress and is within the schedule tolerance. Change an assignment or project value and refresh to see the risks recalculate.

## Acceptance

- Test budget boundaries, schedule dates and tolerance, week selection, capacity attribution and zero-budget and single-day projects.
- Include all projects, even those with no flags, in stable ID order.
- Show the numbers behind each risk and distinguish high, medium and no risk.
- Verify the integrated page against the real API and preserve previous tests.

## Delivery

Backend and frontend can work independently from the shared contract. The technical lead reviews both branches and verifies integration. The product owner accepts the running page.
