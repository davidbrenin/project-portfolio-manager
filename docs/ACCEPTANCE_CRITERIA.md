# Acceptance criteria

## Milestone 1

- Both applications start locally using documented commands with no paid service or model key.
- The project and employee lists display the five supplied records of each type.
- Users can create and edit projects and employees through the interface.
- Invalid dates, negative money and invalid capacity are rejected with useful messages.
- Changes persist across backend restarts.
- Repeating the seed operation creates no duplicates and preserves edits.
- An explicit demo reset restores the fictional seed records.
- The frontend shows loading, empty and API error states.
- Automated backend tests cover valid and invalid requests, missing records, persistence and seed behavior.
- Frontend tests cover at least one form interaction and an API error state.
- The reviewer records commands and outcomes and flags unverified checks.

## Later demonstration targets

- Employee 1 has 55 assigned hours in the week starting 2027-01-11 against a capacity of 40.
- Project 3 has forecast cost above budget.
- Project 4 is within budget and has progress consistent with its demo schedule.
- A proposed schedule change is applied only after manager approval.
