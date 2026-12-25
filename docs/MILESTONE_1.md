# Milestone 1 — Foundation

## Deliverable

Produce a locally runnable frontend and backend with persistent project and employee management and repeatable fictional seed data.

## Backend assignment

Implement FastAPI, SQLite, project and employee models and the milestone 1 routes in API_CONTRACT.md. Load the supplied seed files with stable IDs. Repeated seeding must preserve existing edits and avoid duplicates. Provide a separate, explicit demo reset command that restores seed data. Add pytest coverage and setup instructions.

Seed assignments for future resource analysis, including the deliberately overloaded week. Provide persistence for assignments now. Assignment editing and risk analysis belong to later milestones.

## Frontend assignment

Implement the Next.js shell and project and employee list/create/edit screens. Connect to the milestone 1 API. Provide loading, empty, validation and error states. Use temporary fixtures only when needed and remove or clearly isolate them when connecting the API. Add tests for key interactions and setup instructions.

## Review and acceptance

Codex checks the integrated application against ACCEPTANCE_CRITERIA.md. The product owner evaluates the running screens and accepts or requests changes.

## Handoff order

1. Approve this scope and the API contract.
2. Backend agent implements the API and seed loader.
3. Frontend agent can start from the contract and integrate when the API is ready.
4. Technical lead reviews integration and test evidence.
5. Product owner accepts the milestone.

No AI calls, scheduling solver, approvals or deployment are required in this milestone.
