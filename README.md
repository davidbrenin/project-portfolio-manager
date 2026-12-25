# Project Portfolio Manager

A proposed single-company management workspace for tracking projects, staffing, budgets and AI-assisted decisions.

## Current status

The foundation design, agent instructions, API specification and fictional seed data are prepared. Application code has not been implemented.

## Start here

1. Read `docs/VISION.md` and `docs/ARCHITECTURE.md`.
2. Review `docs/API_CONTRACT.md` and `docs/ACCEPTANCE_CRITERIA.md`.
3. Give the backend OpenHands session `backend/AGENTS.md` and the foundation backend task in `docs/agents/BACKEND.md`.
4. Give the frontend session `frontend/AGENTS.md` and `docs/agents/FRONTEND.md`.
5. Use `docs/agents/REVIEWER.md` for the Codex review after the foundation is implemented.

The first implementation milestone is defined in `docs/MILESTONE_1.md`. Run agents only after approving that assignment. Setup and startup commands will be added by the implementation agents.

## Data

`data/seed/` contains fictional records. The fixed demonstration reference date is in `scenario.json`. The backend agent will implement an idempotent seed loader and explicit demo reset.
