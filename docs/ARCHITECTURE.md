# Scaffold design

## Components

- Next.js with TypeScript and Tailwind CSS provides the management interface. Recharts is reserved for portfolio visualizations.
- FastAPI provides a JSON REST API. SQLite stores projects, employees, assignments, recommendations and decisions.
- A Python service layer owns validation and deterministic budget, capacity and schedule calculations.
- LangGraph will coordinate the later analysis and approval workflow. Groq is an optional explanation provider using a server-side key. The application must retain a deterministic demo path when no key is available.
- OpenHands with DeepSeek is used by the development team. It is separate from the model used inside the application.

## Intended layout

```text
backend/
  AGENTS.md
  app/
    main.py
    database.py
    models/
    routes/
    services/
  scripts/
  tests/
  requirements.txt
frontend/
  AGENTS.md
  app/
  components/
  lib/
  tests/
  package.json
data/seed/
docs/
```

Only create application modules as needed for the assigned milestone. The directories and files above describe the target scaffold.

## Data model

- Project has an integer ID, name, budget, forecast cost, start date, deadline, priority and progress percentage.
- Employee has an integer ID, name, role and weekly capacity in hours.
- Assignment links a project and employee to a Monday week start and allocated hours.
- Recommendation records the risk, proposed change, explanation, source snapshot and status.
- Decision records the recommendation, outcome and timestamp. Approval must recheck the current plan before applying a change.

Store money in integer cents and dates as ISO dates. Use the fixed seed reference date for the demo and tests. Later analysis should accept an explicit reference date.

## Responsibilities

The API is authoritative. The frontend renders API responses and submits user changes. Business calculations live in Python. AI may explain calculated options. A manager must approve a proposed change before it is applied.

## Local development

Run the backend and frontend as separate local processes. The backend owns the SQLite file. Set the frontend API base URL through local configuration. No paid service is required for milestone 1.
