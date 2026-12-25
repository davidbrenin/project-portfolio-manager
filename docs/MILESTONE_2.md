# Milestone 2 — Resource management

## Goal
Managers allocate employees to projects by week and see when total allocation exceeds weekly capacity.

## Scope
- Persist and manage weekly assignments through the API.
- Show capacity, assigned hours, excess hours and project breakdowns.
- Add a Resources page with week selection and assignment creation, editing and removal.
- Overloads remain visible and editable. They warn the manager and do not block saving.
- Use the existing fictional data. No model calls or paid services are needed.

## Delivery order
1. Backend implements docs/API_CONTRACT_M2.md and tests calculations and persistence.
2. Frontend implements Resources against the contract. Labelled fixtures may be used during development.
3. Codex reviews both branches and verifies the integrated application.
4. The product owner evaluates and accepts the milestone.

## Demonstration
For the seed week 2027-01-11, Alex Morgan has 55 assigned hours against a 40-hour capacity. Show 15 excess hours and the Customer Portal and Mobile Platform breakdown. Reduce Mobile Platform from 25 to 10 hours and confirm the total becomes 40 with no overload.

## Acceptance
- Create, edit and remove an assignment, with changes persisted after restart.
- Reject missing references, invalid weeks, invalid hours and duplicate combinations as documented.
- Calculate totals for the selected week, including employees with zero assignments.
- Show overload and available capacity below, at and above capacity.
- Show loading, empty, error and retry states. Confirm removal before submitting it.
- Run backend tests and frontend tests, lint, typecheck and production build. Verify the demo against the real API.

## Out of scope
Budget forecasts, automatic scheduling, AI recommendations, approvals, authentication and deployment remain future work.

