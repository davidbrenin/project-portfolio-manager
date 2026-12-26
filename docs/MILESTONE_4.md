# Milestone 4 — Scheduling recommendations

## Goal

Compare possible ways to relieve a staffing overload before a manager decides what to change.

## Scope

- Add a deterministic LangGraph workflow that evaluates moving some hours from an overloaded employee's assignment to the following week.
- Expose a read-only recommendation preview using API_CONTRACT_M4.md.
- Add a Recommendations page with a reference date, ranked options, before/after hours and loading, empty, error and retry states.
- Keep the demo usable with no model key or paid service.

## Demo

For 2027-01-11, Alex Morgan has 55 hours against 40 capacity. Compare moving 15 hours of Customer Portal or Mobile Platform to the week of 2027-01-18. Each option independently brings Alex to 40 hours in the source week and 15 hours in the destination week. Previewing never changes assignments.

## Acceptance

- Generate feasible, independently evaluated options using current records and the contract rules.
- Test no overload, no destination capacity, existing destination assignment, deadline, ranking and repeatability.
- Show demo options and tradeoffs, including an empty result.
- Verify the integrated live API and run all existing checks.

## Out of scope

Approval, rejection, applying changes, persisted recommendations, model explanations and automatic scheduling belong to later milestones.
