# Portfolio Manager — frontend

Next.js (App Router) and TypeScript frontend for the fictional Meridian Digital portfolio
workspace. Milestone 1 covers the application shell plus project and employee management.
Milestone 2 adds the weekly resource plan with assignment management.

## Requirements

- Node.js 20.9 or newer (verified with Node 24)
- npm
- The FastAPI backend from `backend/` for live data (optional for a fixture-only preview)

## Start locally

```bash
cd frontend
npm install
cp .env.example .env.local   # optional, the defaults below are used without it
npm run dev
```

Open http://localhost:3000. Start the backend first if you want live data; it is expected at
http://127.0.0.1:8000 as defined in `docs/API_CONTRACT.md`.

### Configuration

| Variable | Default | Purpose |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | `http://127.0.0.1:8000` | Base URL of the milestone 1 API |
| `NEXT_PUBLIC_DATA_SOURCE` | `api` | `api` calls the backend, `fixtures` uses bundled demo records |
| `NEXT_ALLOWED_DEV_ORIGINS` | unset | Comma-separated proxy or tunnel hostnames allowed to load dev assets |

`NEXT_PUBLIC_*` values are read when the dev server or production build starts, so restart
`npm run dev` after editing `.env.local`.

### Preview without the backend

```bash
NEXT_PUBLIC_DATA_SOURCE=fixtures npm run dev
```

Fixture mode uses the fictional records copied from `data/seed` in `lib/fixtures.ts`. The shell
shows a persistent “Fixture data” banner and the footer states the active data source. Fixture
changes live in memory only and reset on reload. Switch back by setting
`NEXT_PUBLIC_DATA_SOURCE=api`; no code changes are needed.

## Screens

| Route | Purpose |
|---|---|
| `/` | Overview and milestone scope |
| `/projects` | Project list with loading, empty and API error states |
| `/projects/new` | Create a project |
| `/projects/{id}/edit` | Edit a project |
| `/employees` | Employee list with loading, empty and API error states |
| `/employees/new` | Create an employee |
| `/employees/{id}/edit` | Edit an employee |
| `/resources` | Weekly resource plan with assignment create, edit and remove |

Forms validate against the contract before submitting: names must be non-blank, money is entered
in US dollars and sent as integer cents, the deadline must not be earlier than the start date,
progress is a whole number from 0 to 100 and weekly capacity is a whole number from 1 to 168.
FastAPI `422` field details are mapped back onto the matching inputs, and network or server
failures appear in a focused error summary while the entered values are preserved.

## Resources (milestone 2)

The Resources page plans one Monday-to-Sunday week at a time. It requests
`GET /resource-load?week_start=…` and `GET /projects`, then shows every employee with their
capacity, assigned hours, available hours and project breakdown. Overloads appear in a rose badge
and meter but never block saving.

- Week selection: a date input plus previous/next/demo-week buttons. Typed dates snap to the
  Monday of that week, matching the contract rule that a week starts on Monday.
- Assignment create/edit: an inline form with employee, project and integer hours (1–168). The
  current week is fixed for the form, so editing never moves an assignment to another week.
- Duplicate employee/project/week combinations are caught before submitting and also handled
  from the API `409` response.
- Removal always asks for confirmation in a dialog (Escape and Cancel close it) and reports delete
  failures without losing the assignment.
- Empty weeks and empty employee/project stores have dedicated messages, and load failures show a
  retry action.

The milestone demonstration uses the seed week `2027-01-11`: Alex Morgan shows 55 assigned hours
against a 40-hour capacity, so 15 excess hours with Customer Portal (30 h) and Mobile Platform
(25 h). Editing Mobile Platform to 10 hours produces 40 assigned hours and “At capacity”.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint with the Next.js core-web-vitals and TypeScript rules |
| `npm run typecheck` | TypeScript project check |
| `npm test` | Run the Vitest suite once |
| `npm run test:watch` | Run Vitest in watch mode |

## Tests

`npm test` runs 104 Vitest tests across 19 files. Components render with Testing Library and
jsdom; API behaviour is exercised against real local `node:http` servers instead of mocked
`fetch`. Coverage includes:

- Contract validation (dates, money, capacity, priority, progress, week starts, assignment hours)
- API client requests, `404`, `409`, `422` field mapping, `204` deletes, `5xx` and
  unreachable-backend messages
- Fixture repository create/edit/delete behaviour for projects, employees and assignments
- Weekly load arithmetic: ordering, week filtering, zero-assignment employees, available and
  overload hours
- Project, employee and resource list loading, seed records, empty and API error states with retry
- Assignment create, edit and duplicate handling, including the 55-to-40-hour demonstration
- Switching assignment editors or edit/create modes so the draft matches the selected record
- Confirmation, cancellation, Escape and failed deletion of assignments

## Scope and limitations

Milestones 1 and 2 only. Budget forecasting, automatic scheduling, dashboard analytics, AI
recommendations and decision approval are deferred. There is no authentication, and fixture mode
keeps changes in memory only. Projects and employees cannot be deleted from the UI. Assignment
editing keeps the selected week, so moving work between weeks means removing and recreating the
assignment. The frontend sends the complete editable record on `PATCH`; the API contract allows a
partial subset, so a future optimisation can send only changed fields.
